const w = @import("std").os.windows;
const wide = @import("std").unicode.utf8ToUtf16LeStringLiteral;
extern "shell32" fn ShellExecuteW(?w.HWND, ?w.LPCWSTR, w.LPCWSTR, ?w.LPCWSTR, ?w.LPCWSTR, i32) callconv(w.WINAPI) usize;
extern "user32" fn MessageBoxW(?w.HWND, w.LPCWSTR, w.LPCWSTR, u32) callconv(w.WINAPI) i32;
const std = @import("std");
fn launch() !void {
    const allocator = std.heap.page_allocator;
    const dir = try std.fs.getAppDataDir(allocator, "HiiumaaSimulator");
    try std.fs.cwd().makePath(dir);
    const path = try std.fs.path.join(allocator, &.{dir, "Hiiumaa.html"});
    try std.fs.cwd().writeFile(.{.sub_path=path, .data=@embedFile("Hiiumaa.html")});
    if (ShellExecuteW(null, wide("open"), try std.unicode.utf8ToUtf16LeAllocZ(allocator,path), null,null,1) <= 32) return error.Browser;
}
pub fn main() void {
    launch() catch {
        _ = MessageBoxW(null, wide("Mängu avamine ebaõnnestus. Proovi faili Hiiumaa.html."), wide("Hiiumaa"),16);
    };
}
