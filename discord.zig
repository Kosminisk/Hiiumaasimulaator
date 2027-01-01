// Discord desktop IPC only. No account data, credentials or save data are used.
const std = @import("std");
const win = std.os.windows;
const wide = std.unicode.utf8ToUtf16LeStringLiteral;
const call = win.WINAPI;

// Public application identifier configured for Hiiumaa in PR #61.
const application_id = "1587951001481117758";
pub const available = validId(application_id);

extern "kernel32" fn SetNamedPipeHandleState(win.HANDLE, *const u32, ?*const u32, ?*const u32) callconv(call) i32;

// Only these codes can cross the WebView boundary. Never relay arbitrary text.
const names = [_][]const u8{
    "off", "menu", "map", "walk", "cycle", "ride", "car", "scooter", "boat", "plane", "chute", "race", "work",
};
const descriptions = [_][]const u8{
    "",                    "Peamenüüs",          "Uurib Hiiumaa kaarti", "Avastab saart jalgsi", "Väntab jalgrattaga",
    "Ratsutab Hiiumaal",   "Sõidab autoga",       "Sõidab rolleriga",    "Sõidab paadiga",      "Lendab Hiiumaa kohal",
    "Laskub langevarjuga", "Osaleb võidusõidul", "Teeb saarel tööd",
};
var presence = std.atomic.Value(u8).init(0);
pub var connected = std.atomic.Value(bool).init(false);

pub fn update(message: []const u16) void {
    inline for (names, 0..) |name, index| {
        if (std.mem.eql(u16, message, wide("hiiumaa.discord." ++ name))) {
            if (index == 0 or start()) presence.store(index, .release);
            return;
        }
    }
}

pub fn clear() void {
    presence.store(0, .release);
}

var stopping = std.atomic.Value(bool).init(false);
var worker: ?std.Thread = null;

fn validId(id: []const u8) bool {
    if (id.len < 17 or id.len > 20) return false;
    for (id) |digit| if (!std.ascii.isDigit(digit)) return false;
    return id[0] != '0';
}

fn start() bool {
    if (!available) return false;
    if (worker == null) worker = std.Thread.spawn(.{}, run, .{std.time.timestamp()}) catch return false;
    return true;
}

pub fn stop() void {
    clear();
    stopping.store(true, .release);
    if (worker) |thread| thread.join();
    worker = null;
}

const builtin = @import("builtin");
const pipe_prefix = if (builtin.is_test) "\\\\.\\pipe\\hiiumaa-rpc-test-" else "\\\\.\\pipe\\discord-ipc-";

fn connect() ?win.HANDLE {
    inline for ("0123456789") |digit| {
        // Local pipe, open existing without waiting. Limit server impersonation to identification.
        const h = win.kernel32.CreateFileW(wide(pipe_prefix ++ &[_]u8{digit}), 0xc0000000, 0, null, 3, 0x00110000, null);
        if (@intFromPtr(h) != std.math.maxInt(usize)) {
            const nowait: u32 = 1;
            if (SetNamedPipeHandleState(h, &nowait, null, null) != 0) return h;
            win.CloseHandle(h);
        }
    }
    return null;
}

fn encode(buf: []u8, op: u32, body: []const u8) ?[]const u8 {
    if (buf.len < 8 or body.len > buf.len - 8) return null;
    std.mem.writeInt(u32, buf[0..4], op, .little);
    std.mem.writeInt(u32, buf[4..8], @intCast(body.len), .little);
    @memcpy(buf[8..][0..body.len], body);
    return buf[0 .. 8 + body.len];
}

fn send(pipe: win.HANDLE, op: u32, body: []const u8) bool {
    var buf: [1032]u8 = undefined;
    const packet = encode(&buf, op, body) orelse return false;
    var wrote: u32 = 0;
    return win.kernel32.WriteFile(pipe, packet.ptr, @intCast(packet.len), &wrote, null) != 0 and wrote == packet.len;
}

fn hello(buf: []u8, id: []const u8) ![]const u8 {
    if (!validId(id)) return error.InvalidApplication;
    return std.fmt.bufPrint(buf, "{{\"v\":1,\"client_id\":\"{s}\"}}", .{id});
}

fn activity(buf: []u8, pid: u32, since: i64, index: u8, seq: u32) ![]const u8 {
    if (index == 0)
        return std.fmt.bufPrint(buf, "{{\"cmd\":\"SET_ACTIVITY\",\"nonce\":\"hiiumaa-clear\",\"args\":{{\"pid\":{d},\"activity\":null}}}}", .{pid});
    if (index >= descriptions.len) return error.InvalidActivity;
    const payload = .{
        .cmd = "SET_ACTIVITY",
        .nonce = try std.fmt.bufPrint(buf[buf.len - 32 ..], "hiiumaa-{d}", .{seq}),
        .args = .{ .pid = pid, .activity = .{
            .details = "Hiiumaa simulaator",
            .state = descriptions[index],
            .timestamps = .{ .start = since },
        } },
    };
    var stream = std.io.fixedBufferStream(buf[0 .. buf.len - 32]);
    try std.json.stringify(payload, .{}, stream.writer());
    return stream.getWritten();
}

const Event = struct { cmd: ?[]const u8 = null, evt: ?[]const u8 = null };
fn isEvent(body: []const u8, event: []const u8) bool {
    const obj = std.json.parseFromSlice(Event, std.heap.page_allocator, body, .{ .ignore_unknown_fields = true }) catch return false;
    defer obj.deinit();
    return std.mem.eql(u8, obj.value.evt orelse return false, event) and
        (std.mem.eql(u8, event, "ERROR") or std.mem.eql(u8, obj.value.cmd orelse return false, "DISPATCH"));
}

fn active() bool {
    return presence.load(.acquire) != 0 and !stopping.load(.acquire);
}

fn serve(pipe: win.HANDLE, since: i64) void {
    var out: [512]u8 = undefined;
    if (!send(pipe, 0, hello(&out, application_id) catch return)) return;
    const pid = win.kernel32.GetCurrentProcessId();
    var ready = false;
    var shown: u8 = 0;
    var seq: u32 = 0;
    var next: i64 = 0;
    defer connected.store(false, .release);
    defer if (shown != 0) {
        if (activity(&out, pid, since, 0, 0)) |msg| _ = send(pipe, 1, msg) else |_| {}
    };
    var data: [64 * 1024 + 8]u8 = undefined;
    var used: usize = 0;
    const deadline = std.time.milliTimestamp() + 3000;
    while (active()) {
        if (!ready and std.time.milliTimestamp() > deadline) return;
        // The byte pipe is in PIPE_NOWAIT mode. Avoid PeekNamedPipe, which can
        // block on synchronous handles even in non-wait mode.
        if (used < data.len) {
            var n: u32 = 0;
            if (win.kernel32.ReadFile(pipe, data[used..].ptr, @intCast(data.len - used), &n, null) != 0) {
                used += n;
            } else if (win.kernel32.GetLastError() != .NO_DATA) return;
        }
        var offset: usize = 0;
        while (used - offset >= 8) {
            const op = std.mem.readInt(u32, data[offset..][0..4], .little);
            const size = std.mem.readInt(u32, data[offset + 4 ..][0..4], .little);
            if (size > data.len - 8) return;
            if (used - offset < 8 + size) break;
            const body = data[offset + 8 ..][0..size];
            offset += 8 + size;
            if (op == 2 or (op == 1 and isEvent(body, "ERROR"))) return;
            if (op == 3 and !send(pipe, 4, body)) return;
            if (op == 1 and !ready and isEvent(body, "READY")) {
                ready = true;
                connected.store(true, .release);
            }
        }
        // Coalesce rapid state changes. Clearing the activity never waits.
        const current = presence.load(.acquire);
        const now = std.time.milliTimestamp();
        if (ready and current != 0 and current != shown and now >= next) {
            seq +%= 1;
            if (!send(pipe, 1, activity(&out, pid, since, current, seq) catch return)) return;
            shown = current;
            next = now + @as(i64, if (builtin.is_test) 250 else 15000);
        }
        if (offset > 0) {
            std.mem.copyForwards(u8, data[0 .. used - offset], data[offset..used]);
            used -= offset;
        }
        std.time.sleep(100 * std.time.ns_per_ms);
    }
}

fn run(since: i64) void {
    while (!stopping.load(.acquire)) {
        if (active()) {
            if (connect()) |pipe| {
                serve(pipe, since);
                win.CloseHandle(pipe);
            }
            // Retry without stopping the game if Discord is not installed or restarts.
            for (0..50) |_| {
                if (!active()) break;
                std.time.sleep(100 * std.time.ns_per_ms);
            }
        } else std.time.sleep(100 * std.time.ns_per_ms);
    }
}

test "blank ID disables integration; local handshake and activity wire shape" {
    try std.testing.expect(!validId(""));
    var buf: [512]u8 = undefined;
    try std.testing.expectError(error.InvalidApplication, hello(&buf, "1234"));
    try std.testing.expectEqualStrings("{\"v\":1,\"client_id\":\"12345678901234567\"}", try hello(&buf, "12345678901234567"));
    const msg = try activity(&buf, 42, 100, 6, 1);
    const parsed = try std.json.parseFromSlice(std.json.Value, std.testing.allocator, msg, .{});
    defer parsed.deinit();
    const obj = parsed.value.object.get("args").?.object.get("activity").?.object;
    try std.testing.expectEqual(@as(usize, 3), obj.count());
    try std.testing.expectEqualStrings("Hiiumaa simulaator", obj.get("details").?.string);
    try std.testing.expectEqual(@as(i64, 100), obj.get("timestamps").?.object.get("start").?.integer);
    try std.testing.expect(std.mem.indexOf(u8, try activity(&buf, 42, 100, 0, 0), "\"activity\":null") != null);
    try std.testing.expectEqualStrings("Sõidab autoga", obj.get("state").?.string);
    try std.testing.expectError(error.InvalidActivity, activity(&buf, 42, 100, 250, 1));
    try std.testing.expectEqual(names.len, descriptions.len);
    var frame: [32]u8 = undefined;
    const packet = encode(&frame, 1, "{}").?;
    try std.testing.expectEqualSlices(u8, &.{ 1, 0, 0, 0, 2, 0, 0, 0, '{', '}' }, packet);
    try std.testing.expect(isEvent("{\"cmd\":\"DISPATCH\",\"evt\":\"READY\",\"data\":{}}", "READY"));
    try std.testing.expect(!isEvent("{\"evt\":\"READY\"}", "READY"));
}

// A separate pipe namespace keeps Windows tests isolated from real clients.
fn expectPacket(pipe: win.HANDLE, op: u32, fragment: []const u8) !void {
    var bytes: [1032]u8 = undefined;
    var have: usize = 0;
    var size: usize = 8;
    for (0..400) |_| {
        var n: u32 = 0;
        if (win.kernel32.ReadFile(pipe, bytes[have..].ptr, @intCast(size - have), &n, null) != 0) have += n;
        if (have >= 8) {
            try std.testing.expectEqual(op, std.mem.readInt(u32, bytes[0..4], .little));
            size = 8 + @as(usize, std.mem.readInt(u32, bytes[4..8], .little));
            try std.testing.expect(size <= bytes.len);
            if (have == size) {
                try std.testing.expect(std.mem.indexOf(u8, bytes[8..size], fragment) != null);
                return;
            }
        }
        std.time.sleep(20 * std.time.ns_per_ms);
    }
    return error.PacketTimeout;
}

test "Windows RPC waits for READY, changes activities, reconnects and clears" {
    if (builtin.os.tag != .windows) return error.SkipZigTest;
    update(wide("hiiumaa.discord.some-private-string"));
    try std.testing.expect(worker == null);
    defer stop();
    for (0..2) |round| {
        const pipe = win.kernel32.CreateNamedPipeW(wide(pipe_prefix ++ "0"), 3, 1, 1, 4096, 4096, 0, null);
        try std.testing.expect(@intFromPtr(pipe) != std.math.maxInt(usize));
        defer win.CloseHandle(pipe);
        if (round == 0) update(wide("hiiumaa.discord.walk"));
        try expectPacket(pipe, 0, application_id);
        try std.testing.expect(send(pipe, 3, "ping"));
        try expectPacket(pipe, 4, "ping");
        try std.testing.expect(send(pipe, 1, "{\"cmd\":\"DISPATCH\",\"evt\":\"READY\"}"));
        if (round == 0) {
            try expectPacket(pipe, 1, "Avastab saart jalgsi");
            update(wide("hiiumaa.discord.scooter"));
        }
        try expectPacket(pipe, 1, "Sõidab rolleriga");
        if (round == 1) {
            clear();
            try expectPacket(pipe, 1, "\"activity\":null");
        }
    }
}
