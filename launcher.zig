// The Windows program: one window filled by the game. WebView2, which is part of
// Windows 11 and most Windows 10 computers, draws it. Without it the game opens in the browser.
const std = @import("std");
const discord = @import("discord.zig");
const w = std.os.windows;
const wide = std.unicode.utf8ToUtf16LeStringLiteral;
const api = w.WINAPI;
const Str = w.LPCWSTR;
const Rect = extern struct { left: i32 = 0, top: i32 = 0, right: i32 = 0, bottom: i32 = 0 };
const Message = extern struct { hwnd: ?w.HWND, message: u32, wparam: usize, lparam: isize, time: u32, x: i32, y: i32, private: u32 };
const Class = extern struct {
    size: u32 = @sizeOf(Class), style: u32 = 0, proc: *const fn (w.HWND, u32, usize, isize) callconv(api) isize,
    class_extra: i32 = 0, window_extra: i32 = 0, instance: ?*anyopaque, icon: ?*anyopaque, cursor: ?*anyopaque,
    background: ?*anyopaque, menu: ?Str = null, name: Str, small_icon: ?*anyopaque,
};
const Placement = extern struct { length: u32 = @sizeOf(Placement), flags: u32 = 0, show: u32 = 0, min: [2]i32 = .{ 0, 0 }, max: [2]i32 = .{ 0, 0 }, normal: Rect = .{} };
const Monitor = extern struct { size: u32 = @sizeOf(Monitor), monitor: Rect = .{}, work: Rect = .{}, flags: u32 = 0 };
const Flash = extern struct { size: u32 = @sizeOf(Flash), hwnd: w.HWND, flags: u32 = 2, count: u32 = 3, timeout: u32 = 0 };
extern "shell32" fn ShellExecuteW(?w.HWND, ?Str, Str, ?Str, ?Str, i32) callconv(api) usize;
extern "user32" fn MessageBoxW(?w.HWND, Str, Str, u32) callconv(api) i32;
extern "user32" fn RegisterClassExW(*const Class) callconv(api) u16;
extern "user32" fn CreateWindowExW(u32, Str, Str, u32, i32, i32, i32, i32, ?w.HWND, ?*anyopaque, ?*anyopaque, ?*anyopaque) callconv(api) ?w.HWND;
extern "user32" fn DefWindowProcW(w.HWND, u32, usize, isize) callconv(api) isize;
extern "user32" fn ShowWindow(w.HWND, i32) callconv(api) i32;
extern "user32" fn DestroyWindow(w.HWND) callconv(api) i32;
extern "user32" fn PostQuitMessage(i32) callconv(api) void;
extern "user32" fn GetMessageW(*Message, ?w.HWND, u32, u32) callconv(api) i32;
extern "user32" fn PostMessageW(?w.HWND, u32, usize, isize) callconv(api) i32;
extern "user32" fn SendMessageTimeoutW(w.HWND, u32, usize, isize, u32, u32, *usize) callconv(api) isize;
extern "user32" fn TranslateMessage(*const Message) callconv(api) i32;
extern "user32" fn DispatchMessageW(*const Message) callconv(api) isize;
extern "user32" fn GetClientRect(w.HWND, *Rect) callconv(api) i32;
extern "user32" fn GetWindowLongPtrW(w.HWND, i32) callconv(api) isize;
extern "user32" fn SetWindowLongPtrW(w.HWND, i32, isize) callconv(api) isize;
extern "user32" fn SetWindowPos(w.HWND, ?w.HWND, i32, i32, i32, i32, u32) callconv(api) i32;
extern "user32" fn GetWindowPlacement(w.HWND, *Placement) callconv(api) i32;
extern "user32" fn SetWindowPlacement(w.HWND, *const Placement) callconv(api) i32;
extern "user32" fn MonitorFromWindow(w.HWND, u32) callconv(api) ?*anyopaque;
extern "user32" fn GetMonitorInfoW(?*anyopaque, *Monitor) callconv(api) i32;
extern "user32" fn LoadIconW(?*anyopaque, usize) callconv(api) ?*anyopaque;
extern "user32" fn LoadCursorW(?*anyopaque, usize) callconv(api) ?*anyopaque;
extern "user32" fn SetProcessDPIAware() callconv(api) i32;
extern "user32" fn FindWindowW(Str, ?Str) callconv(api) ?w.HWND;
extern "user32" fn GetWindowRect(w.HWND, *Rect) callconv(api) i32;
extern "user32" fn MonitorFromRect(*const Rect, u32) callconv(api) ?*anyopaque;
extern "user32" fn GetWindowThreadProcessId(w.HWND, *u32) callconv(api) u32;
extern "user32" fn AllowSetForegroundWindow(u32) callconv(api) i32;
extern "user32" fn SetForegroundWindow(w.HWND) callconv(api) i32;
extern "user32" fn IsIconic(w.HWND) callconv(api) i32;
extern "user32" fn IsZoomed(w.HWND) callconv(api) i32;
extern "user32" fn FlashWindowEx(*const Flash) callconv(api) i32;
extern "kernel32" fn CreateMutexW(?*anyopaque, i32, Str) callconv(api) ?w.HANDLE;
extern "kernel32" fn ReleaseMutex(w.HANDLE) callconv(api) i32;
extern "kernel32" fn WaitForSingleObject(w.HANDLE, u32) callconv(api) u32;
extern "gdi32" fn CreateSolidBrush(u32) callconv(api) ?*anyopaque;
extern "ole32" fn CoInitializeEx(?*anyopaque, u32) callconv(api) i32;
extern "ole32" fn CoTaskMemFree(?*anyopaque) callconv(api) void;
extern "kernel32" fn SetEnvironmentVariableW(Str, ?Str) callconv(api) i32;

// ---- WebView2 is reached through COM: an object starts with its table of functions. ----
const Object = extern struct { table: [*]const *const anyopaque };
fn call(object: *Object, comptime slot: usize, args: anytype) i32 {
    // Slots are positions in the tables of WebView2.h.
    const list = @typeInfo(@TypeOf(args)).Struct.fields;
    const f = object.table[slot];
    return switch (list.len) {
        1 => @as(*const fn (*Object, list[0].type) callconv(api) i32, @ptrCast(f))(object, args[0]),
        2 => @as(*const fn (*Object, list[0].type, list[1].type) callconv(api) i32, @ptrCast(f))(object, args[0], args[1]),
        else => @compileError("unexpected number of arguments"),
    };
}
fn keep(object: *Object) void {
    _ = @as(*const fn (*Object) callconv(api) u32, @ptrCast(object.table[1]))(object);
}
const unknown_id = w.GUID.parse("{00000000-0000-0000-c000-000000000046}");
fn Handler(comptime id: []const u8, comptime invoke: *const anyopaque) type {
    // One static object for each callback, so counting references is not needed.
    return struct {
        const own_id = w.GUID.parse(id);
        const table = [4]*const anyopaque{ @ptrCast(&query), @ptrCast(&count), @ptrCast(&count), invoke };
        var object = Object{ .table = &table };
        fn query(self: *Object, wanted: *const w.GUID, out: *?*Object) callconv(api) i32 {
            const known = std.meta.eql(wanted.*, own_id) or std.meta.eql(wanted.*, unknown_id);
            out.* = if (known) self else null;
            return if (known) 0 else @bitCast(@as(u32, 0x80004002));
        }
        fn count(_: *Object) callconv(api) u32 {
            return 1;
        }
    };
}
const EnvironmentReady = Handler("{4e8a3389-c9d8-4bd2-b6b5-124fee6cc14d}", @ptrCast(&environmentReady));
const ControllerReady = Handler("{6c4819f3-c9b7-4260-8127-c9f5bde7f68c}", @ptrCast(&controllerReady));
const FullScreen = Handler("{e45d98b1-afef-45be-8baf-6c7728867f73}", @ptrCast(&fullScreen));
const CloseAsked = Handler("{5c19e9e0-092f-486b-affa-ca8231913039}", @ptrCast(&closeAsked));

const DiscordScript = Handler("{b99369f3-9b11-47b5-bc6f-8e7895fcea17}", @ptrCast(&discordScriptReady));
const DiscordToggle = Handler("{57213f19-00e6-49fa-8e07-898ea01ecbd2}", @ptrCast(&discordToggle));
const DiscordNav = Handler("{9adbe429-f36d-432b-9ddc-f8881fbd76e3}", @ptrCast(&discordNav));
const discord_ui = @embedFile("discord-settings.js");
var launch_view: ?*Object = null;

var window: w.HWND = undefined;
var controller: ?*Object = null;
var game: [:0]const u16 = undefined; // Path of the unpacked game.
var address: [:0]const u16 = undefined; // The same as a file:// address.
var before = Placement{};
const frame: isize = 0x00CF0000; // WS_OVERLAPPEDWINDOW
const activate_existing: u32 = 0x8001; // WM_APP + 1
const bounds_file = "window.json";
const WindowState = struct { bounds: Rect, maximized: bool = false };
var normal_bounds: ?Rect = null;
var normal_maximized = false;
var window_dir: ?std.fs.Dir = null;

fn environmentReady(_: *Object, result: i32, environment: ?*Object) callconv(api) i32 {
    if (result < 0 or environment == null) inBrowser() else if (call(environment.?, 3, .{ window, &ControllerReady.object }) < 0) inBrowser();
    return 0;
}
fn controllerReady(_: *Object, result: i32, made: ?*Object) callconv(api) i32 {
    if (result < 0 or made == null) {
        inBrowser();
        return 0;
    }
    controller = made;
    keep(made.?);
    fit();
    var view: ?*Object = null;
    if (call(made.?, 25, .{&view}) < 0 or view == null) {
        inBrowser();
        return 0;
    }
    var settings: ?*Object = null;
    if (call(view.?, 3, .{&settings}) >= 0 and settings != null) {
        const off: i32 = 0;
        inline for (.{ 10, 12, 14, 18 }) |slot| _ = call(settings.?, slot, .{off}); // Status bar, tools, menu, zoom.
        // The game uses keys such as F1 itself.
        const third = w.GUID.parse("{fdb5ab74-af33-4854-84f0-0a631deb5eba}");
        var newer: ?*Object = null;
        if (call(settings.?, 0, .{ &third, &newer }) >= 0 and newer != null) _ = call(newer.?, 24, .{off});
    }
    var token: i64 = 0;
    _ = call(view.?, 52, .{ &FullScreen.object, &token });
    _ = call(view.?, 59, .{ &CloseAsked.object, &token });
    var installed = false;
    if (discord.available) {
        installed = call(view.?, 34, .{ &DiscordToggle.object, &token }) >= 0 and
            call(view.?, 7, .{ &DiscordNav.object, &token }) >= 0 and discord.start();
    }
    const script_text: []const u8 = if (installed)
        "(() => { const canUseDiscord = true;\n" ++ discord_ui ++ "\n})();"
    else
        "(() => { const canUseDiscord = false;\n" ++ discord_ui ++ "\n})();";
    launch_view = view;
    const memory = std.heap.page_allocator;
    const script = std.unicode.utf8ToUtf16LeAllocZ(memory, script_text) catch {
        navigateGame();
        return 0;
    };
    defer memory.free(script);
    // Register before navigation so the injected UI never reaches a normal browser.
    if (call(view.?, 27, .{ script.ptr, &DiscordScript.object }) < 0) navigateGame();
    return 0;
}
fn navigateGame() void {
    const view = launch_view orelse return;
    launch_view = null;
    if (call(view, 5, .{address.ptr}) < 0) inBrowser() else if (controller) |made| _ = call(made, 12, .{@as(i32, 0)});
}
fn discordScriptReady(_: *Object, _: i32, _: ?Str) callconv(api) i32 {
    navigateGame();
    return 0;
}
fn discordNav(_: *Object, _: *Object, _: *Object) callconv(api) i32 {
    discord.presence.store(false, .release);
    return 0;
}
fn discordToggle(_: *Object, _: *Object, args: *Object) callconv(api) i32 {
    var from: ?[*:0]u16 = null;
    if (call(args, 3, .{&from}) < 0 or from == null) return 0;
    defer CoTaskMemFree(from.?);
    if (!std.mem.eql(u16, std.mem.span(from.?), address)) return 0;
    var msg: ?[*:0]u16 = null;
    if (call(args, 5, .{&msg}) < 0 or msg == null) return 0;
    defer CoTaskMemFree(msg.?);
    const value = std.mem.span(msg.?);
    if (std.mem.eql(u16, value, wide("hiiumaa.discord.on"))) discord.presence.store(true, .release);
    if (std.mem.eql(u16, value, wide("hiiumaa.discord.off"))) discord.presence.store(false, .release);
    return 0;
}
fn fullScreen(_: *Object, view: *Object, _: ?*anyopaque) callconv(api) i32 {
    var on: i32 = 0;
    _ = call(view, 54, .{&on});
    const style = GetWindowLongPtrW(window, -16);
    if (on != 0 and style & frame != 0) {
        var screen = Monitor{};
        if (GetWindowPlacement(window, &before) == 0 or GetMonitorInfoW(MonitorFromWindow(window, 2), &screen) == 0) return 0;
        const m = screen.monitor;
        _ = SetWindowLongPtrW(window, -16, style & ~frame);
        _ = SetWindowPos(window, null, m.left, m.top, m.right - m.left, m.bottom - m.top, 0x0224);
    } else if (on == 0 and style & frame == 0) {
        _ = SetWindowLongPtrW(window, -16, style | frame);
        _ = SetWindowPlacement(window, &before);
        _ = SetWindowPos(window, null, 0, 0, 0, 0, 0x0227);
    }
    return 0;
}
fn closeAsked(_: *Object, _: *Object, _: ?*anyopaque) callconv(api) i32 {
    // "Välju" in the main menu. Closing waits until WebView2 has finished this call.
    _ = PostMessageW(window, 0x0010, 0, 0);
    return 0;
}
fn fit() void {
    if (controller) |c| {
        var area = Rect{};
        _ = GetClientRect(window, &area);
        _ = call(c, 6, .{area});
    }
}

// One launcher per app-data profile in this Windows session. Try the mutex
// again if the first process exits before handing off its window.
fn acquire(mutex: w.HANDLE, class: Str) !bool {
    for (0..50) |_| {
        switch (WaitForSingleObject(mutex, 80)) {
            0, 0x80 => return true, // WAIT_OBJECT_0 / WAIT_ABANDONED
            0x102 => {}, // WAIT_TIMEOUT
            else => return error.Instance,
        }
        if (FindWindowW(class, null)) |other| {
            var owner: u32 = 0;
            _ = GetWindowThreadProcessId(other, &owner);
            if (owner == 0) continue;
            // Windows can deny foreground stealing. Pass the shell's grant to
            // the first process when available; the first flashes if denied.
            _ = AllowSetForegroundWindow(owner);
            var accepted: usize = 0;
            // Do not mistake a queued message to a closing window for a handoff.
            if (SendMessageTimeoutW(other, activate_existing, 0, 0, 0x23, 80, &accepted) != 0 and accepted == 1) return false;
        }
    }
    return error.Instance;
}

fn setDpiAwareness() void {
    if (w.kernel32.GetModuleHandleW(wide("user32.dll"))) |user| {
        if (w.kernel32.GetProcAddress(user, "SetProcessDpiAwarenessContext")) |f| {
            const set: *const fn (isize) callconv(api) i32 = @ptrCast(f);
            if (set(-4) != 0) return; // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2
        }
    }
    _ = SetProcessDPIAware();
}

fn writeIfChanged(dir: std.fs.Dir, name: []const u8, bytes: []const u8) !bool {
    if (try sameBytes(dir, name, bytes)) return false;
    var output = try dir.atomicFile(name, .{});
    defer output.deinit();
    try output.file.writeAll(bytes);
    try output.file.sync();
    try output.finish();
    return true;
}

fn sameBytes(dir: std.fs.Dir, name: []const u8, bytes: []const u8) !bool {
    const file = dir.openFile(name, .{}) catch |err| switch (err) {
        error.FileNotFound => return false,
        else => return err,
    };
    defer file.close();
    if (try file.getEndPos() != bytes.len) return false;
    var buf: [8192]u8 = undefined;
    var offset: usize = 0;
    while (offset < bytes.len) {
        const size = @min(buf.len, bytes.len - offset);
        if (try file.readAll(buf[0..size]) != size or !std.mem.eql(u8, buf[0..size], bytes[offset..][0..size])) return false;
        offset += size;
    }
    return true;
}

fn fitsWorkArea(bounds: Rect, work: Rect) bool {
    const width = @as(i64, bounds.right) - bounds.left;
    const height = @as(i64, bounds.bottom) - bounds.top;
    // GetWindowRect includes invisible resize borders, especially at high DPI.
    // Keep snap-to-edge positions while still rejecting genuinely offscreen windows.
    const inset: i64 = 32;
    return width >= 320 and height >= 240 and
        @as(i64, bounds.left) >= @as(i64, work.left) - inset and @as(i64, bounds.top) >= @as(i64, work.top) - inset and
        @as(i64, bounds.right) <= @as(i64, work.right) + inset and @as(i64, bounds.bottom) <= @as(i64, work.bottom) + inset;
}

fn validBounds(bounds: Rect) bool {
    // Reject malformed coordinates before passing them to Win32.
    if (@as(i64, bounds.right) - bounds.left < 320 or @as(i64, bounds.bottom) - bounds.top < 240) return false;
    const screen = MonitorFromRect(&bounds, 0) orelse return false;
    var info = Monitor{};
    return GetMonitorInfoW(screen, &info) != 0 and fitsWorkArea(bounds, info.work);
}

fn readWindow(dir: std.fs.Dir, memory: std.mem.Allocator) ?WindowState {
    const json = dir.readFileAlloc(memory, bounds_file, 1024) catch return null;
    defer memory.free(json);
    const parsed = std.json.parseFromSlice(WindowState, memory, json, .{}) catch return null;
    defer parsed.deinit();
    const settings = parsed.value;
    return if (validBounds(settings.bounds)) settings else null;
}

fn rememberBounds(hwnd: w.HWND) void {
    if (IsIconic(hwnd) != 0 or IsZoomed(hwnd) != 0 or GetWindowLongPtrW(hwnd, -16) & frame == 0) return;
    var bounds = Rect{};
    if (GetWindowRect(hwnd, &bounds) != 0 and validBounds(bounds)) normal_bounds = bounds;
}

fn saveWindow(hwnd: w.HWND) void {
    const dir = window_dir orelse return;
    rememberBounds(hwnd);
    const bounds = normal_bounds orelse return;
    const memory = std.heap.page_allocator;
    const settings = WindowState{ .bounds = bounds, .maximized = normal_maximized };
    const json = std.json.stringifyAlloc(memory, settings, .{}) catch return;
    defer memory.free(json);
    _ = writeIfChanged(dir, bounds_file, json) catch return;
}
fn windowEvent(hwnd: w.HWND, message: u32, wparam: usize, lparam: isize) callconv(api) isize {
    switch (message) {
        0x0002 => {
            launch_view = null;
            discord.presence.store(false, .release);
            PostQuitMessage(0);
        },
        0x0003 => rememberBounds(hwnd), // Moved.
        0x0005 => { // Resized.
            fit();
            // Ignore minimization and the transient borderless fullscreen size.
            if (GetWindowLongPtrW(hwnd, -16) & frame != 0) {
                if (wparam == 2) normal_maximized = true else if (wparam == 0) normal_maximized = false;
            }
            rememberBounds(hwnd);
        },
        0x0010 => { // Closing.
            saveWindow(hwnd);
            return DefWindowProcW(hwnd, message, wparam, lparam);
        },
        0x02E0 => { // WM_DPICHANGED: use the target monitor's physical rectangle.
            if (GetWindowLongPtrW(hwnd, -16) & frame != 0) {
                const suggested: *const Rect = @ptrFromInt(@as(usize, @bitCast(lparam)));
                _ = SetWindowPos(hwnd, null, suggested.left, suggested.top, suggested.right - suggested.left, suggested.bottom - suggested.top, 0x0014);
            }
            fit();
        },
        activate_existing => {
            if (IsIconic(hwnd) != 0) _ = ShowWindow(hwnd, 9); // SW_RESTORE
            if (SetForegroundWindow(hwnd) == 0) _ = FlashWindowEx(&.{ .hwnd = hwnd });
            return 1;
        },
        0x0007 => if (controller) |c| { // Focused: give the keyboard to the game.
            _ = call(c, 12, .{@as(i32, 0)});
        },
        else => return DefWindowProcW(hwnd, message, wparam, lparam),
    }
    return 0;
}
fn inBrowser() void {
    if (ShellExecuteW(null, wide("open"), game, null, null, 1) <= 32) failed();
    _ = DestroyWindow(window);
}
fn failed() void {
    _ = MessageBoxW(null, wide("Mängu avamine ebaõnnestus. Proovi faili Hiiumaa.html."), wide("Hiiumaa"), 16);
}

fn launch() !void {
    const memory = std.heap.page_allocator;
    const dir = try std.fs.getAppDataDir(memory, "HiiumaaSimulator");
    const identity = std.hash.Wyhash.hash(0, dir);
    const mutex_name = try std.fmt.allocPrint(memory, "Local\\HiiumaaSimulator-{x}", .{identity});
    const class_name = try std.fmt.allocPrint(memory, "HiiumaaSimulator-{x}", .{identity});
    const class_name_w = try std.unicode.utf8ToUtf16LeAllocZ(memory, class_name);
    const mutex = CreateMutexW(null, 0, (try std.unicode.utf8ToUtf16LeAllocZ(memory, mutex_name)).ptr) orelse return error.Instance;
    defer _ = w.kernel32.CloseHandle(mutex);
    if (!try acquire(mutex, class_name_w.ptr)) return;
    defer _ = ReleaseMutex(mutex);

    try std.fs.cwd().makePath(dir);
    var data = try std.fs.cwd().openDir(dir, .{});
    defer data.close();
    window_dir = data;
    _ = try writeIfChanged(data, "Hiiumaa.html", @embedFile("Hiiumaa.html"));
    const path = try std.fs.path.join(memory, &.{ dir, "Hiiumaa.html" });
    game = try std.unicode.utf8ToUtf16LeAllocZ(memory, path);
    // User names may hold letters such as õ or a space.
    var url = std.ArrayList(u8).init(memory);
    try url.appendSlice("file:///");
    for (path) |c| switch (c) {
        '\\' => try url.append('/'),
        'a'...'z', 'A'...'Z', '0'...'9', '/', ':', '.', '-', '_' => try url.append(c),
        else => try url.writer().print("%{X:0>2}", .{c}),
    };
    address = try std.unicode.utf8ToUtf16LeAllocZ(memory, url.items);

    setDpiAwareness();
    _ = CoInitializeEx(null, 2);
    const instance = w.kernel32.GetModuleHandleW(null);
    const icon = LoadIconW(instance, 1) orelse LoadIconW(null, 32512);
    const class = Class{ .proc = windowEvent, .instance = instance, .icon = icon, .small_icon = icon, .cursor = LoadCursorW(null, 32512), .background = CreateSolidBrush(0x291c10), .name = class_name_w.ptr };
    if (RegisterClassExW(&class) == 0) return error.Window;
    const usual: i32 = std.math.minInt(i32);
    const settings = readWindow(data, memory);
    const bounds = if (settings) |saved| saved.bounds else Rect{ .left = usual, .top = usual, .right = usual + 1280, .bottom = usual + 760 };
    window = CreateWindowExW(0, class_name_w.ptr, wide("Hiiumaa simulaator"), 0x02CF0000, bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top, null, null, instance, null) orelse return error.Window;
    rememberBounds(window);
    normal_maximized = if (settings) |saved| saved.maximized else true;
    _ = ShowWindow(window, if (normal_maximized) 3 else 1);
    defer discord.stop();
    startView(memory, dir) catch inBrowser();
    var message: Message = undefined;
    while (GetMessageW(&message, null, 0, 0) > 0) {
        _ = TranslateMessage(&message);
        _ = DispatchMessageW(&message);
    }
}
fn startView(memory: std.mem.Allocator, dir: []const u8) !void {
    const loader = try std.fs.path.join(memory, &.{ dir, "WebView2Loader.dll" });
    // Another open game may be using the file already.
    std.fs.cwd().writeFile(.{ .sub_path = loader, .data = @embedFile("vendor/WebView2Loader.dll") }) catch {};
    const library = try w.LoadLibraryW(try std.unicode.utf8ToUtf16LeAllocZ(memory, loader));
    const start = w.kernel32.GetProcAddress(library, "CreateCoreWebView2EnvironmentWithOptions") orelse return error.Loader;
    // The opening film plays with sound at once.
    _ = SetEnvironmentVariableW(wide("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"), wide("--autoplay-policy=no-user-gesture-required"));
    // Saved games live here and stay when the program is replaced.
    const saves = try std.unicode.utf8ToUtf16LeAllocZ(memory, try std.fs.path.join(memory, &.{ dir, "WebView" }));
    const create: *const fn (?Str, ?Str, ?*Object, *Object) callconv(api) i32 = @ptrCast(start);
    if (create(null, saves, null, &EnvironmentReady.object) < 0) return error.Missing;
}
pub fn main() void {
    launch() catch failed();
}

test "HTML is unchanged unless its bytes differ" {
    var tmp = std.testing.tmpDir(.{});
    defer tmp.cleanup();
    const dir = tmp.dir;
    try std.testing.expect(try writeIfChanged(dir, "game.html", "old"));
    try std.testing.expect(!try writeIfChanged(dir, "game.html", "old"));
    try std.testing.expect(try writeIfChanged(dir, "game.html", "new"));
    const final = try dir.readFileAlloc(std.testing.allocator, "game.html", 10);
    defer std.testing.allocator.free(final);
    try std.testing.expectEqualStrings("new", final);
}

test "saved bounds accept a negative-coordinate monitor but reject corrupted or offscreen rectangles" {
    const work = Rect{ .left = -1920, .top = 0, .right = 0, .bottom = 1040 };
    try std.testing.expect(fitsWorkArea(.{ .left = -1800, .top = 70, .right = -600, .bottom = 900 }, work));
    try std.testing.expect(fitsWorkArea(.{ .left = -1932, .top = -12, .right = -950, .bottom = 1052 }, work));
    try std.testing.expect(!fitsWorkArea(.{ .left = -1800, .top = 70, .right = 50, .bottom = 900 }, work));
    try std.testing.expect(!fitsWorkArea(.{ .left = 900, .right = 600, .bottom = 900 }, work));
    try std.testing.expect(!fitsWorkArea(.{ .left = -200, .right = 0, .bottom = 900 }, work));
}
