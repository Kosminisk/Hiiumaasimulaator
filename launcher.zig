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
    const frame: isize = 0x00CF0000; // WS_OVERLAPPEDWINDOW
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
    var area = Rect{};
    _ = GetClientRect(window, &area);
    if (controller) |c| _ = call(c, 6, .{area});
}
fn windowEvent(hwnd: w.HWND, message: u32, wparam: usize, lparam: isize) callconv(api) isize {
    switch (message) {
        0x0002 => {
            launch_view = null;
            discord.presence.store(false, .release);
            PostQuitMessage(0);
        },
        0x0005 => fit(), // Resized.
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
    try std.fs.cwd().makePath(dir);
    const path = try std.fs.path.join(memory, &.{ dir, "Hiiumaa.html" });
    try std.fs.cwd().writeFile(.{ .sub_path = path, .data = @embedFile("Hiiumaa.html") });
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

    _ = SetProcessDPIAware();
    _ = CoInitializeEx(null, 2);
    const instance = w.kernel32.GetModuleHandleW(null);
    const icon = LoadIconW(instance, 1) orelse LoadIconW(null, 32512);
    const class = Class{ .proc = windowEvent, .instance = instance, .icon = icon, .small_icon = icon, .cursor = LoadCursorW(null, 32512), .background = CreateSolidBrush(0x291c10), .name = wide("Hiiumaa") };
    if (RegisterClassExW(&class) == 0) return error.Window;
    const usual: i32 = std.math.minInt(i32);
    window = CreateWindowExW(0, wide("Hiiumaa"), wide("Hiiumaa simulaator"), 0x02CF0000, usual, usual, 1280, 760, null, null, instance, null) orelse return error.Window;
    _ = ShowWindow(window, 3);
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
