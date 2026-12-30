// Discord desktop IPC only. No account data, credentials or save data are used.
const std = @import("std");
const win = std.os.windows;
const wide = std.unicode.utf8ToUtf16LeStringLiteral;
const call = win.WINAPI;

// Fill in your own Discord Application ID to enable the EXE settings toggle.
const application_id = "";
pub const available = validId(application_id);

extern "kernel32" fn SetNamedPipeHandleState(win.HANDLE, *const u32, ?*const u32, ?*const u32) callconv(call) i32;
extern "kernel32" fn PeekNamedPipe(win.HANDLE, ?*anyopaque, u32, ?*u32, *u32, ?*u32) callconv(call) i32;

pub var presence = std.atomic.Value(bool).init(false);
var stopping = std.atomic.Value(bool).init(false);
var worker: ?std.Thread = null;

fn validId(id: []const u8) bool {
    if (id.len < 17 or id.len > 20) return false;
    for (id) |digit| if (!std.ascii.isDigit(digit)) return false;
    return id[0] != '0';
}

pub fn start() bool {
    if (!available) return false;
    if (worker == null) worker = std.Thread.spawn(.{}, run, .{std.time.timestamp()}) catch return false;
    return true;
}

pub fn stop() void {
    stopping.store(true, .release);
    if (worker) |thread| thread.join();
    worker = null;
}

fn connect() ?win.HANDLE {
    inline for ("0123456789") |digit| {
        // Local pipe, open existing without waiting. Limit server impersonation to identification.
        const h = win.kernel32.CreateFileW(wide("\\\\.\\pipe\\discord-ipc-" ++ &[_]u8{digit}), 0xc0000000, 0, null, 3, 0x00110000, null);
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
    return buf[0..8 + body.len];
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

fn activity(buf: []u8, pid: u32, since: ?i64) ![]const u8 {
    return if (since) |stamp|
        std.fmt.bufPrint(buf, "{{\"cmd\":\"SET_ACTIVITY\",\"nonce\":\"hiiumaa-set\",\"args\":{{\"pid\":{d},\"activity\":{{\"details\":\"Hiiumaa simulaator\",\"timestamps\":{{\"start\":{d}}}}}}}}}", .{ pid, stamp })
    else
        std.fmt.bufPrint(buf, "{{\"cmd\":\"SET_ACTIVITY\",\"nonce\":\"hiiumaa-clear\",\"args\":{{\"pid\":{d},\"activity\":null}}}}", .{pid});
}

const Event = struct { cmd: ?[]const u8 = null, evt: ?[]const u8 = null };
fn isEvent(body: []const u8, event: []const u8) bool {
    const obj = std.json.parseFromSlice(Event, std.heap.page_allocator, body, .{ .ignore_unknown_fields = true }) catch return false;
    defer obj.deinit();
    return std.mem.eql(u8, obj.value.evt orelse return false, event) and
        (std.mem.eql(u8, event, "ERROR") or std.mem.eql(u8, obj.value.cmd orelse return false, "DISPATCH"));
}

fn active() bool {
    return presence.load(.acquire) and !stopping.load(.acquire);
}

fn serve(pipe: win.HANDLE, since: i64) void {
    var out: [512]u8 = undefined;
    if (!send(pipe, 0, hello(&out, application_id) catch return)) return;
    const pid = win.kernel32.GetCurrentProcessId();
    var shown = false;
    defer if (shown) {
        if (activity(&out, pid, null)) |msg| _ = send(pipe, 1, msg) else |_| {}
    };
    var data: [64 * 1024 + 8]u8 = undefined;
    var used: usize = 0;
    const deadline = std.time.milliTimestamp() + 3000;
    while (active()) {
        if (!shown and std.time.milliTimestamp() > deadline) return;
        var ready: u32 = 0;
        if (PeekNamedPipe(pipe, null, 0, null, &ready, null) == 0) return;
        if (ready != 0 and used < data.len) {
            var n: u32 = 0;
            const size = @min(ready, data.len - used);
            if (win.kernel32.ReadFile(pipe, data[used..].ptr, @intCast(size), &n, null) == 0 or n == 0) return;
            used += n;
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
            if (op == 1 and !shown and isEvent(body, "READY")) {
                if (!active() or !send(pipe, 1, activity(&out, pid, since) catch return)) return;
                shown = true;
            }
        }
        if (offset > 0) {
            std.mem.copyForwards(u8, data[0..used - offset], data[offset..used]);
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

test "disabled by default; local handshake and activity wire shape" {
    try std.testing.expect(!available);
    var buf: [512]u8 = undefined;
    try std.testing.expectError(error.InvalidApplication, hello(&buf, "1234"));
    try std.testing.expectEqualStrings("{\"v\":1,\"client_id\":\"12345678901234567\"}", try hello(&buf, "12345678901234567"));
    const msg = try activity(&buf, 42, 100);
    const parsed = try std.json.parseFromSlice(std.json.Value, std.testing.allocator, msg, .{});
    defer parsed.deinit();
    const obj = parsed.value.object.get("args").?.object.get("activity").?.object;
    try std.testing.expectEqual(@as(usize, 2), obj.count());
    try std.testing.expectEqualStrings("Hiiumaa simulaator", obj.get("details").?.string);
    try std.testing.expectEqual(@as(i64, 100), obj.get("timestamps").?.object.get("start").?.integer);
    try std.testing.expect(std.mem.indexOf(u8, try activity(&buf, 42, null), "\"activity\":null") != null);
    var frame: [32]u8 = undefined;
    const packet = encode(&frame, 1, "{}").?;
    try std.testing.expectEqualSlices(u8, &.{1,0,0,0,2,0,0,0,'{','}'}, packet);
    try std.testing.expect(isEvent("{\"cmd\":\"DISPATCH\",\"evt\":\"READY\",\"data\":{}}", "READY"));
    try std.testing.expect(!isEvent("{\"evt\":\"READY\"}", "READY"));
}
