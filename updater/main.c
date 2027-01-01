#define UNICODE
#define _UNICODE
#include <windows.h>
#include <commctrl.h>
#include <olectl.h>
#include <winhttp.h>
#include <bcrypt.h>
#include <shlobj.h>
#include <stdio.h>
#include <wchar.h>
#include "manifest.h"

#define ROOT L"/maidla63/Hiiumaasimulaator/releases/"
#define DONE (WM_APP+1)
#define TOTAL (WM_APP+4)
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

static void headlines(const WCHAR *text);
static void setLog(const char *utf8) {
    WCHAR decoded[32768], lines[65536];
    int n = MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,utf8,-1,decoded,32768);
    if (!n) return;
    int j = 0;
    for (int i = 0; i < n; ++i) {
        if (decoded[i] == L'\n' && (!i || decoded[i-1] != L'\r')) lines[j++] = L'\r';
        lines[j++] = decoded[i];
    }
    headlines(lines);
    SetWindowTextW(logView,lines);
}
static WCHAR game[MAX_PATH], bundled[MAX_PATH], temp[MAX_PATH];
static HFONT heading, normal, bold;
static Release offer, pending;
static uint64_t installed;
static BOOL busy, downloading;
static DWORD received, expected;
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
    if (file) {
        DWORD length;
        size = sizeof(length);
        if (WinHttpQueryHeaders(req,WINHTTP_QUERY_CONTENT_LENGTH|WINHTTP_QUERY_FLAG_NUMBER,NULL,&length,&size,NULL)) {
            if (length>MAX_GAME) goto done;
            PostMessageW(window,TOTAL,length,0);
        }
    }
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
        ok = fetch(ROOT L"latest/download/SHA256SUMS.txt",NULL,&pending,NULL);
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

#include "home.h"

static void refresh(void) {
    BOOL install = downloading || !installed || offer.version>installed;
    EnableWindow(play,installed && !downloading);
    EnableWindow(update,!busy);
    ShowWindow(play,installed && !downloading ? SW_SHOW : SW_HIDE);
    MoveWindow(install ? update : play,706,492,230,54,TRUE);
    MoveWindow(install ? play : update,504,492,184,54,TRUE);
    SetWindowTextW(update,downloading ? L"Laadin alla…" : busy ? L"Kontrollin…" :
        offer.version > installed ? (installed ? L"Uuenda mängu" : L"Laadi mäng alla") :
        installed ? L"Kontrolli uuendusi" : L"Proovi uuesti");
    RedrawWindow(window,NULL,NULL,RDW_INVALIDATE|RDW_ALLCHILDREN);
}

static void start(void) {
    if (busy) return;
    busy = TRUE;
    received = expected = 0;
    downloading = offer.version > installed;
    statusText = downloading ? L"Laadin mängu alla…" : L"Kontrollin uuendusi…";
    refresh();
    HANDLE thread = CreateThread(NULL,0,worker,downloading ? &offer : NULL,0,NULL);
    if (thread) CloseHandle(thread);
    else PostMessageW(window,DONE,0,0);
}

static LRESULT CALLBACK proc(HWND h,UINT msg,WPARAM wp,LPARAM lp) {
    switch (msg) {
    case LOG_READY:
        loadingLog = FALSE;
        if (lp) {
            onlineLog = TRUE;
            setLog((const char *)lp);
            for (int i=0;i<3;i++) SetWindowTextW(stories[i],news[i]);
            free((void *)lp);
        }
        RedrawWindow(h,NULL,NULL,RDW_INVALIDATE|RDW_ALLCHILDREN);
        return 0;
    case TOTAL: expected=(DWORD)wp; return 0;
    case WM_CTLCOLORSTATIC:
        if ((HWND)lp==logView) {
            SetTextColor((HDC)wp,WHITE);
            SetBkColor((HDC)wp,PANEL);
            return (LRESULT)logBackground;
        }
        return DefWindowProcW(h,msg,wp,lp);
    case BYTES:
        received = (DWORD)wp;
        InvalidateRect(h,NULL,FALSE);
        return 0;
    case DONE:
        if (downloading) {
            if (wp) installed = offer.version;
            statusText = wp ? L"Mäng on valmis." : L"Uuendus ebaõnnestus. Sule mäng ja proovi uuesti.";
        } else {
            if (wp) offer = pending;
            statusText = !wp ? (installed ? L"Võrguühenduseta saad mängida kohalikku versiooni." : L"Kontrolli internetiühendust ja proovi uuesti.") :
                offer.version > installed ? L"Saadaval on uus versioon" : L"Kasutad uusimat versiooni.";
        }
        busy = downloading = FALSE;
        refresh();
        return 0;
    case WM_COMMAND:
        if (LOWORD(wp) == HISTORY)
            ShellExecuteW(h,L"open",L"https://github.com/maidla63/Hiiumaasimulaator/commits/main/",NULL,NULL,SW_SHOWNORMAL);
        if (LOWORD(wp)==HOME) page(FALSE,-1);
        if (LOWORD(wp)==GUIDE)
            ShellExecuteW(h,L"open",L"https://github.com/maidla63/Hiiumaasimulaator/blob/main/docs/mangujuhend.md",NULL,NULL,SW_SHOWNORMAL);
        if (LOWORD(wp)==NEXT || LOWORD(wp)==PREV) {
            slide=(slide+(LOWORD(wp)==NEXT ? 1 : 2))%3;
            InvalidateRect(h,NULL,FALSE);
        }
        if (LOWORD(wp)==LOG_BUTTON) page(TRUE,-1);
        if (LOWORD(wp)>=STORY && LOWORD(wp)<STORY+3) page(TRUE,LOWORD(wp)-STORY);
        if (LOWORD(wp) == UPDATE) start();
        if (LOWORD(wp) == PLAY && installed && !downloading) {
            const WCHAR *exe = fileVersion(bundled) == installed ? bundled : game;
            if ((INT_PTR)ShellExecuteW(h,L"open",exe,NULL,NULL,SW_SHOWNORMAL) > 32) DestroyWindow(h);
            else MessageBoxW(h,L"Mängu käivitamine ebaõnnestus.",L"Hiiumaa",MB_ICONERROR);
        }
        return 0;
    case WM_PAINT: {
        PAINTSTRUCT ps;
        HDC dc = BeginPaint(h,&ps);
        HDC back=CreateCompatibleDC(dc);
        HBITMAP buffer=CreateCompatibleBitmap(dc,WIDTH,HEIGHT);
        HGDIOBJ old=SelectObject(back,buffer);
        paint(back);
        BitBlt(dc,0,0,WIDTH,HEIGHT,back,0,0,SRCCOPY);
        SelectObject(back,old);
        DeleteObject(buffer);
        DeleteDC(back);
        EndPaint(h,&ps);
        return 0;
    }
    case WM_DRAWITEM:
        drawButton((DRAWITEMSTRUCT *)lp);
        return TRUE;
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
    OleInitialize(NULL);
    heading=font(43,700); normal=font(16,400); bold=font(20,700);
    brand=font(24,800); title=font(25,700); medium=font(16,600); small=font(12,700);
    logBackground=CreateSolidBrush(PANEL);
    for (int i=0;i<3;i++) {
        scenes[i]=picture(201+i,586,360,TRUE);
        thumbs[i]=picture((int[]){202,204,205}[i],87,64,FALSE);
    }
    DWORD style = WS_CAPTION|WS_SYSMENU|WS_MINIMIZEBOX|WS_CLIPCHILDREN;
    RECT r = {0,0,WIDTH,HEIGHT};
    AdjustWindowRect(&r,style,FALSE);
    window = CreateWindowW(cls.lpszClassName,L"Hiiumaa simulaator",style,CW_USEDEFAULT,CW_USEDEFAULT,
        r.right-r.left,r.bottom-r.top,NULL,NULL,instance,NULL);
    if (!window) return 1;
    button(HOME,L"Avaleht",202,0,102,65);
    logButton=button(LOG_BUTTON,L"Arenduslogi",310,0,123,65);
    button(GUIDE,L"Mängujuhend",440,0,137,65);
    history=button(HISTORY,L"GitHub",589,0,109,65);
    arrows[0]=button(PREV,L"‹",510,393,38,38);
    arrows[1]=button(NEXT,L"›",554,393,38,38);
    play=button(PLAY,L"Mängi",706,492,230,54);
    update=button(UPDATE,L"Kontrolli",504,492,184,54);
    logView=CreateWindowW(L"EDIT",L"",WS_CHILD|WS_TABSTOP|WS_VSCROLL|ES_MULTILINE|ES_READONLY|ES_AUTOVSCROLL,
        26,136,908,312,window,(HMENU)105,instance,NULL);
    SendMessageW(logView,WM_SETFONT,(WPARAM)normal,FALSE);
    SendMessageW(logView,EM_SETMARGINS,EC_LEFTMARGIN,20);
    setLog(fallback);
    for (int i=0;i<3;i++) stories[i]=button(STORY+i,news[i],634,134+i*112,302,90);
    HANDLE reader=CreateThread(NULL,0,logWorker,NULL,0,NULL);
    if (reader) { loadingLog=TRUE; CloseHandle(reader); }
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
