#define UNICODE
#define _UNICODE
#include <windows.h>
#include <winhttp.h>
#include <bcrypt.h>
#include <shlobj.h>
#include <stdio.h>
#include "manifest.h"

#define ROOT L"/maidla63/Hiiumaasimulaator/releases/"
#define DONE (WM_APP+1)
#define BYTES (WM_APP+2)
#define LOG_READY (WM_APP+3)
#define LOG_BUTTON 103
#define HISTORY 104
#define PLAY 101
#define UPDATE 102
#define MAX_GAME (256u * 1024 * 1024)

static HWND window, play, update, logButton, history, logView;
static BOOL showingLog, loadingLog, onlineLog;
static const char fallback[] =
#include "../dist/log.inc"
;

static void setLog(const char *utf8) {
    WCHAR decoded[32768], lines[65536];
    int n = MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,utf8,-1,decoded,32768);
    if (!n) return;
    int j = 0;
    for (int i = 0; i < n; ++i) {
        if (decoded[i] == L'\n' && (!i || decoded[i-1] != L'\r')) lines[j++] = L'\r';
        lines[j++] = decoded[i];
    }
    SetWindowTextW(logView,lines);
}
static WCHAR game[MAX_PATH], bundled[MAX_PATH], temp[MAX_PATH];
static HFONT heading, normal, bold;
static Release offer;
static uint64_t installed;
static BOOL busy, downloading;
static DWORD received;
static const WCHAR *statusText;

static uint64_t fileVersion(const WCHAR *path) {
    DWORD dummy, n = GetFileVersionInfoSizeW(path, &dummy);
    if (!n || n > 1024*1024) return 0;
    void *buf = malloc(n);
    VS_FIXEDFILEINFO *info;
    UINT size;
    uint64_t v = 0;
    if (buf && GetFileVersionInfoW(path, 0, n, buf) &&
        VerQueryValueW(buf, L"\\", (void **)&info, &size) && size >= sizeof(*info))
        v = ((uint64_t)info->dwFileVersionMS << 16) | (info->dwFileVersionLS >> 16);
    free(buf);
    return v;
}

static void formatVersion(WCHAR *s, uint64_t v) {
    swprintf(s, 32, L"v%u.%u.%u", (unsigned)(v>>32), (unsigned)(v>>16)&65535, (unsigned)v&65535);
}

// A fixed HTTPS origin. GitHub redirects release files to its asset CDN.
static BOOL fetch(const WCHAR *path, HANDLE file, Release *release, char *log) {
    BOOL ok = FALSE;
    HINTERNET session = WinHttpOpen(L"HiiumaaLauncher/1.0", WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, NULL, NULL, 0);
    HINTERNET conn = NULL, req = NULL;
    BCRYPT_ALG_HANDLE alg = NULL;
    BCRYPT_HASH_HANDLE hash = NULL;
    DWORD code, size = sizeof(code), count, total = 0, written;
    char data[65536], manifest[32768];
    unsigned char digest[32];
    if (!session) goto done;
    WinHttpSetTimeouts(session, 5000, 7000, 10000, 20000);
    conn = WinHttpConnect(session, L"github.com", INTERNET_DEFAULT_HTTPS_PORT, 0);
    if (!conn) goto done;
    req = WinHttpOpenRequest(conn, L"GET", path, NULL, NULL, NULL, WINHTTP_FLAG_SECURE | WINHTTP_FLAG_REFRESH);
    if (!req || !WinHttpSendRequest(req,NULL,0,NULL,0,0,0) || !WinHttpReceiveResponse(req,NULL) ||
        !WinHttpQueryHeaders(req,WINHTTP_QUERY_STATUS_CODE|WINHTTP_QUERY_FLAG_NUMBER,NULL,&code,&size,NULL) ||
        code != 200) goto done;
    if (file && (BCryptOpenAlgorithmProvider(&alg,BCRYPT_SHA256_ALGORITHM,NULL,0) ||
                 BCryptCreateHash(alg,&hash,NULL,0,NULL,0,0))) goto done;
    for (;;) {
        if (!WinHttpReadData(req,data,sizeof(data),&count)) goto done;
        if (!count) break;
        if (file) {
            if (total + count > MAX_GAME || BCryptHashData(hash,(PUCHAR)data,count,0) ||
                !WriteFile(file,data,count,&written,NULL) || written != count) goto done;
            if ((total>>18) != ((total+count)>>18)) PostMessageW(window,BYTES,total+count,0);
        } else {
            if (total + count >= sizeof(manifest) || memchr(data,0,count)) goto done;
            memcpy(manifest+total,data,count);
        }
        total += count;
    }
    if (file) {
        ok = total > 0 && !BCryptFinishHash(hash,digest,sizeof(digest),0) &&
             !memcmp(digest,release->hash,sizeof(digest)) && FlushFileBuffers(file);
    } else {
        manifest[total] = 0;
        if (log) {
            ok = total > 0 && MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,manifest,-1,NULL,0) > 0;
            if (ok) memcpy(log,manifest,total+1);
        } else ok = parseRelease(manifest,release);
    }
done:
    if (hash) BCryptDestroyHash(hash);
    if (alg) BCryptCloseAlgorithmProvider(alg,0);
    if (req) WinHttpCloseHandle(req);
    if (conn) WinHttpCloseHandle(conn);
    if (session) WinHttpCloseHandle(session);
    return ok;
}

static DWORD WINAPI logWorker(void *unused) {
    (void)unused;
    char *text = malloc(32768);
    if (text && !fetch(ROOT L"latest/download/Arenduslogi.txt",NULL,NULL,text)) {
        free(text);
        text = NULL;
    }
    if (!PostMessageW(window,LOG_READY,0,(LPARAM)text)) free(text);
    return 0;
}

static DWORD WINAPI worker(void *arg) {
    BOOL ok = FALSE;
    if (!arg) {
        ok = fetch(ROOT L"latest/download/SHA256SUMS.txt",NULL,&offer,NULL);
    } else {
        WCHAR tag[32], path[192];
        formatVersion(tag,offer.version);
        swprintf(path,192,ROOT L"download/%ls/Hiiumaa.exe",tag);
        DeleteFileW(temp);
        HANDLE file = CreateFileW(temp,GENERIC_WRITE,0,NULL,CREATE_NEW,FILE_ATTRIBUTE_NORMAL,NULL);
        if (file != INVALID_HANDLE_VALUE) {
            ok = fetch(path,file,&offer,NULL);
            CloseHandle(file);
            ok = ok && fileVersion(temp) == offer.version &&
                MoveFileExW(temp,game,MOVEFILE_REPLACE_EXISTING|MOVEFILE_WRITE_THROUGH);
            if (!ok) DeleteFileW(temp);
        }
    }
    PostMessageW(window,DONE,ok,0);
    return 0;
}

static void refresh(void) {
    EnableWindow(play,installed && !downloading);
    EnableWindow(update,!busy);
    SetWindowTextW(update,offer.version > installed ?
        (installed ? L"Uuenda mängu" : L"Laadi mäng alla") : L"Kontrolli uuendusi");
    InvalidateRect(window,NULL,FALSE);
}

static void start(void) {
    if (busy) return;
    busy = TRUE;
    received = 0;
    downloading = offer.version > installed;
    statusText = downloading ? L"Laadin mängu alla…" : L"Kontrollin uuendusi…";
    refresh();
    HANDLE thread = CreateThread(NULL,0,worker,downloading ? &offer : NULL,0,NULL);
    if (thread) CloseHandle(thread);
    else PostMessageW(window,DONE,0,0);
}

#define SEA RGB(12,37,53)
#define MINT RGB(100,233,193)
#define WHITE RGB(240,249,250)
#define DIM RGB(165,197,208)

static void block(HDC dc,int x,int y,int w,int h,COLORREF color) {
    RECT r = {x,y,x+w,y+h};
    SetDCBrushColor(dc,color);
    FillRect(dc,&r,GetStockObject(DC_BRUSH));
}
static void label(HDC dc,int x,int y,HFONT font,COLORREF color,const WCHAR *s) {
    SelectObject(dc,font);
    SetBkMode(dc,TRANSPARENT);
    SetTextColor(dc,color);
    TextOutW(dc,x,y,s,lstrlenW(s));
}
static void paint(HDC dc) {
    WCHAR text[128], tag[32];
    block(dc,0,0,580,404,SEA);
    if (showingLog) {
        label(dc,32,31,bold,WHITE,L"Arenduslogi");
        label(dc,310,32,normal,DIM,loadingLog ? L"Kontrollin uuendusi…" :
            onlineLog ? L"Viimane väljalase" : L"Käivitajaga kaasas");
        return;
    }
    block(dc,0,0,580,139,RGB(20,66,85));
    label(dc,32,28,bold,MINT,L"H I I U M A A    /    3 D");
    label(dc,30,55,heading,WHITE,L"Hiiumaa simulaator");
    // Lighthouse and the evening sea.
    block(dc,392,106,188,2,MINT);
    block(dc,430,116,124,2,DIM);
    block(dc,463,126,60,2,MINT);
    block(dc,480,48,30,58,WHITE);
    block(dc,480,64,30,16,RGB(232,84,66));
    block(dc,474,41,42,7,SEA);
    block(dc,486,28,18,13,RGB(255,215,131));
    block(dc,481,22,28,6,SEA);
    if (installed) {
        formatVersion(tag,installed);
        swprintf(text,128,L"Paigaldatud    %ls",tag);
    } else wcscpy(text,L"Mäng on paigaldamata");
    label(dc,32,161,bold,WHITE,text);
    if (downloading) {
        swprintf(text,128,L"Allalaadimine    %.1f MB",received/1048576.0);
    } else if (!busy && offer.version > installed) {
        formatVersion(tag,offer.version);
        swprintf(text,128,L"%ls    %ls",statusText,tag);
    } else wcscpy(text,statusText);
    label(dc,32,197,normal,DIM,text);
}

static LRESULT CALLBACK proc(HWND h,UINT msg,WPARAM wp,LPARAM lp) {
    switch (msg) {
    case LOG_READY:
        loadingLog = FALSE;
        if (lp) {
            onlineLog = TRUE;
            setLog((const char *)lp);
            free((void *)lp);
        }
        InvalidateRect(h,NULL,FALSE);
        return 0;
    case BYTES:
        received = (DWORD)wp;
        InvalidateRect(h,NULL,FALSE);
        return 0;
    case DONE:
        if (downloading) {
            if (wp) installed = offer.version;
            statusText = wp ? L"Mäng on valmis." : L"Uuendus ebaõnnestus. Sule mäng ja proovi uuesti.";
        } else {
            statusText = !wp ? L"Kontroll ebaõnnestus. Kontrolli internetiühendust." :
                offer.version > installed ? L"Saadaval on uus versioon" : L"Kasutad uusimat versiooni.";
        }
        busy = downloading = FALSE;
        refresh();
        return 0;
    case WM_COMMAND:
        if (LOWORD(wp) == HISTORY)
            ShellExecuteW(h,L"open",L"https://github.com/maidla63/Hiiumaasimulaator/commits/main/",NULL,NULL,SW_SHOWNORMAL);
        if (LOWORD(wp) == LOG_BUTTON) {
            showingLog = !showingLog;
            ShowWindow(play,showingLog ? SW_HIDE : SW_SHOW);
            ShowWindow(update,showingLog ? SW_HIDE : SW_SHOW);
            ShowWindow(logView,showingLog ? SW_SHOW : SW_HIDE);
            SetWindowTextW(logButton,showingLog ? L"Tagasi" : L"Arenduslogi");
            if (showingLog && !loadingLog && !onlineLog) {
                HANDLE thread = CreateThread(NULL,0,logWorker,NULL,0,NULL);
                if (thread) { loadingLog = TRUE; CloseHandle(thread); }
            }
            InvalidateRect(h,NULL,FALSE);
        }
        if (LOWORD(wp) == UPDATE) start();
        if (LOWORD(wp) == PLAY && installed && !downloading) {
            const WCHAR *exe = fileVersion(game) == installed ? game : bundled;
            if ((INT_PTR)ShellExecuteW(h,L"open",exe,NULL,NULL,SW_SHOWNORMAL) > 32) DestroyWindow(h);
            else MessageBoxW(h,L"Mängu käivitamine ebaõnnestus.",L"Hiiumaa",MB_ICONERROR);
        }
        return 0;
    case WM_PAINT: {
        PAINTSTRUCT ps;
        HDC dc = BeginPaint(h,&ps);
        paint(dc);
        EndPaint(h,&ps);
        return 0;
    }
    case WM_DRAWITEM: {
        DRAWITEMSTRUCT *d = (DRAWITEMSTRUCT *)lp;
        BOOL off = d->itemState & ODS_DISABLED;
        BOOL primary = d->CtlID == PLAY ? installed != 0 : d->CtlID == UPDATE && !installed;
        HDC dc = d->hDC;
        SetDCBrushColor(dc,off ? RGB(35,59,72) : (d->itemState & ODS_SELECTED) ?
            RGB(109,172,176) : primary ? MINT : RGB(36,80,98));
        FillRect(dc,&d->rcItem,GetStockObject(DC_BRUSH));
        SetBkMode(dc,TRANSPARENT);
        SetTextColor(dc,off ? DIM : primary ? SEA : WHITE);
        SelectObject(dc,bold);
        WCHAR s[64];
        GetWindowTextW(d->hwndItem,s,64);
        DrawTextW(dc,s,-1,&d->rcItem,DT_CENTER|DT_VCENTER|DT_SINGLELINE);
        if (d->itemState & ODS_FOCUS) DrawFocusRect(dc,&d->rcItem);
        return TRUE;
    }
    case WM_DESTROY: PostQuitMessage(0); return 0;
    }
    return DefWindowProcW(h,msg,wp,lp);
}

static HFONT font(int size,int weight) {
    return CreateFontW(-size,0,0,0,weight,0,0,0,DEFAULT_CHARSET,0,0,CLEARTYPE_QUALITY,0,L"Segoe UI");
}

static BOOL paths(void) {
    WCHAR dir[MAX_PATH];
    if (FAILED(SHGetFolderPathW(NULL,CSIDL_LOCAL_APPDATA|CSIDL_FLAG_CREATE,NULL,0,dir)) ||
        wcslen(dir)+48 >= MAX_PATH) return FALSE;
    wcscat(dir,L"\\HiiumaaLauncher");
    if (!CreateDirectoryW(dir,NULL) && GetLastError() != ERROR_ALREADY_EXISTS) return FALSE;
    swprintf(game,MAX_PATH,L"%ls\\Hiiumaa.exe",dir);
    swprintf(temp,MAX_PATH,L"%ls\\Hiiumaa.part",dir);
    DeleteFileW(temp);
    DWORD length = GetModuleFileNameW(NULL,bundled,MAX_PATH);
    if (!length || length >= MAX_PATH) return FALSE;
    WCHAR *base = wcsrchr(bundled,L'\\');
    if (!base || base-bundled+14 >= MAX_PATH || !_wcsicmp(base+1,L"Hiiumaa.exe")) return FALSE;
    wcscpy(base+1,L"Hiiumaa.exe");
    uint64_t a = fileVersion(game), b = fileVersion(bundled);
    installed = a > b ? a : b;
    return TRUE;
}

int WINAPI wWinMain(HINSTANCE instance,HINSTANCE prev,PWSTR cmd,int show) {
    (void)prev; (void)cmd;
    HANDLE lock = CreateMutexW(NULL,FALSE,L"Local\\HiiumaaUpdateWindow");
    if (!lock || GetLastError() == ERROR_ALREADY_EXISTS) return 0;
    if (!paths()) {
        MessageBoxW(NULL,L"Kontrolli kausta õigusi ja nime HiiumaaLauncher.exe.",L"Hiiumaa",MB_ICONERROR);
        return 1;
    }
    WNDCLASSW cls = {0};
    cls.hInstance = instance;
    cls.lpszClassName = L"HiiumaaUpdate";
    cls.hIcon = LoadIconW(instance,MAKEINTRESOURCEW(1));
    cls.hCursor = LoadCursorW(NULL,IDC_ARROW);
    cls.lpfnWndProc = proc;
    if (!RegisterClassW(&cls)) return 1;
    heading = font(37,700); normal = font(17,400); bold = font(18,600);
    DWORD style = WS_CAPTION|WS_SYSMENU|WS_MINIMIZEBOX|WS_CLIPCHILDREN;
    RECT r = {0,0,580,404};
    AdjustWindowRect(&r,style,FALSE);
    window = CreateWindowW(cls.lpszClassName,L"Hiiumaa simulaator",style,CW_USEDEFAULT,CW_USEDEFAULT,
        r.right-r.left,r.bottom-r.top,NULL,NULL,instance,NULL);
    if (!window) return 1;
    DWORD button = WS_VISIBLE|WS_CHILD|WS_TABSTOP|BS_OWNERDRAW;
    play = CreateWindowW(L"BUTTON",L"Mängi",button,32,251,242,56,window,(HMENU)PLAY,instance,NULL);
    update = CreateWindowW(L"BUTTON",L"Kontrolli",button,290,251,258,56,window,(HMENU)UPDATE,instance,NULL);
    logButton = CreateWindowW(L"BUTTON",L"Arenduslogi",button,32,323,242,48,window,(HMENU)LOG_BUTTON,instance,NULL);
    history = CreateWindowW(L"BUTTON",L"GitHub",button,290,323,258,48,window,(HMENU)HISTORY,instance,NULL);
    logView = CreateWindowW(L"EDIT",L"",WS_CHILD|WS_TABSTOP|WS_VSCROLL|ES_MULTILINE|ES_READONLY|ES_AUTOVSCROLL,
        32,70,516,237,window,(HMENU)105,instance,NULL);
    SendMessageW(logView,WM_SETFONT,(WPARAM)normal,FALSE);
    setLog(fallback);
    start();
    ShowWindow(window,show);
    MSG m;
    while (GetMessageW(&m,NULL,0,0) > 0) {
        if (IsDialogMessageW(window,&m)) continue;
        TranslateMessage(&m);
        DispatchMessageW(&m);
    }
    return 0;
}
