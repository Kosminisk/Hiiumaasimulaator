// Fixed logical pixels. Windows scales the launcher for high-DPI desktops.
#define WIDTH 960
#define HEIGHT 568
#define BG RGB(15,19,26)
#define PANEL RGB(24,30,40)
#define CELL RGB(34,42,55)
#define RULE RGB(46,56,70)
#define GOLD RGB(255,195,66)
#define WHITE RGB(246,248,251)
#define DIM RGB(169,182,200)
#define GOOD RGB(91,220,168)
#define HOME 106
#define GUIDE 107
#define PREV 108
#define NEXT 109
#define STORY 110
static HWND arrows[2], stories[3], hot;
static HFONT small, title, brand, medium;
static int slide;
static HBITMAP scenes[3], thumbs[3];
static HBRUSH logBackground;
static WCHAR news[3][100], section[3][100];
static const WCHAR *places[] = {L"Kõpu tuletorn", L"Hiiu väin", L"Kärdla lennuväli"};
static const WCHAR *captions[] = {L"Roni torni ja vaata üle Kõpu poolsaare.", L"Võta paat ja sõida mööda saare rannikut.", L"Tõuse õhku ja vaata saart pilvede alt."};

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
static void textBox(HDC dc,RECT r,HFONT f,COLORREF color,const WCHAR *s,UINT align) {
    SelectObject(dc,f);
    SetBkMode(dc,TRANSPARENT);
    SetTextColor(dc,color);
    DrawTextW(dc,s,-1,&r,align|DT_VCENTER|DT_SINGLELINE|DT_END_ELLIPSIS|DT_NOPREFIX);
}

// Decode the bundled JPEGs only once. Crop to fill, then shade the bottom
// of the wide images so the location and controls stay readable.
static HBITMAP picture(int id,int width,int height,BOOL shade) {
    HRSRC res = FindResourceW(NULL,MAKEINTRESOURCEW(id),RT_RCDATA);
    if (!res) return NULL;
    DWORD size = SizeofResource(NULL,res);
    void *bytes = LockResource(LoadResource(NULL,res));
    IPicture *image = NULL;
    if (!bytes) return NULL;
    HGLOBAL copy = GlobalAlloc(GMEM_MOVEABLE,size);
    if (!copy) return NULL;
    void *ptr = GlobalLock(copy);
    if (!ptr) { GlobalFree(copy); return NULL; }
    memcpy(ptr,bytes,size);
    GlobalUnlock(copy);
    IStream *stream = NULL;
    if (FAILED(CreateStreamOnHGlobal(copy,TRUE,&stream))) { GlobalFree(copy); return NULL; }
    HRESULT hr = OleLoadPicture(stream,size,FALSE,&IID_IPicture,(void **)&image);
    stream->lpVtbl->Release(stream);
    if (FAILED(hr)) return NULL;
    LONG w=0,h=0;
    image->lpVtbl->get_Width(image,&w);
    image->lpVtbl->get_Height(image,&h);
    BITMAPINFO info = {0};
    info.bmiHeader.biSize=sizeof(BITMAPINFOHEADER);
    info.bmiHeader.biWidth=width; info.bmiHeader.biHeight=-height;
    info.bmiHeader.biPlanes=1; info.bmiHeader.biBitCount=32;
    unsigned char *pixels;
    HDC dc=CreateCompatibleDC(NULL);
    HBITMAP bitmap=CreateDIBSection(dc,&info,DIB_RGB_COLORS,(void **)&pixels,NULL,0);
    if (bitmap && w>0 && h>0) {
        HGDIOBJ old=SelectObject(dc,bitmap);
        int sw=min(w,h*width/height), sh=min(h,w*height/width);
        SetStretchBltMode(dc,HALFTONE);
        SetBrushOrgEx(dc,0,0,NULL);
        image->lpVtbl->Render(image,dc,0,0,width,height,(w-sw)/2,(h+sh)/2,sw,-sh,NULL);
        GdiFlush();
        if (shade) for (int y=0;y<height;y++) {
            int fade=min(236,max(0,(y-height/3)*245/(height-height/3)));
            for (int x=0;x<width;x++) {
                unsigned char *p=pixels+4*(y*width+x);
                for (int c=0;c<3;c++) p[c]=(unsigned char)((p[c]*(255-fade)+(22-6*c)*fade)/255);
            }
        }
        SelectObject(dc,old);
    }
    DeleteDC(dc);
    image->lpVtbl->Release(image);
    return bitmap;
}
static void photo(HDC dc,HBITMAP image,int x,int y,int w,int h) {
    if (!image) return;
    HDC src=CreateCompatibleDC(dc);
    HGDIOBJ old=SelectObject(src,image);
    BitBlt(dc,x,y,w,h,src,0,0,SRCCOPY);
    SelectObject(src,old);
    DeleteDC(src);
}

// The first three topic headings of the current release form the feed.
static void headlines(const WCHAR *text) {
    int index=0;
    while (*text && index<3) {
        size_t n=wcscspn(text,L"\r\n");
        const WCHAR *split=wcsstr(text,L"    /    ");
        if (split && split+9<=text+n && n<100) {
            size_t k=(size_t)(split-text);
            wmemcpy(section[index],text,k);
            section[index][k]=0;
            wmemcpy(news[index],split+9,n-k-9);
            news[index][n-k-9]=0;
            // The first release used short keyboard hints as headings.
            if (!wcscmp(news[index],L"M → 1")) wcscpy(news[index],L"1:1 kaardi uuendus");
            if (!wcscmp(news[index],L"Otsing")) wcscpy(news[index],L"Kool ja Selver");
            if (!wcscmp(news[index],L"Parandused")) wcscpy(news[index],L"Telefon ja kiviaiad");
            index++;
        }
        text+=n;
        text+=wcsspn(text,L"\r\n");
    }
}
static void paint(HDC dc) {
    WCHAR text[128], tag[32];
    block(dc,0,0,WIDTH,HEIGHT,BG);
    block(dc,0,0,WIDTH,66,PANEL);
    block(dc,0,65,WIDTH,1,RULE);
    // Lighthouse wordmark
    block(dc,35,13,4,4,GOLD);
    block(dc,30,18,14,3,GOLD);
    block(dc,32,23,10,6,WHITE);
    block(dc,27,30,20,3,GOLD);
    block(dc,31,34,12,6,WHITE);
    block(dc,30,40,14,6,GOLD);
    block(dc,29,46,16,5,WHITE);
    label(dc,60,13,brand,WHITE,L"HIIUMAA");
    label(dc,62,38,small,GOLD,L"S I M U L A A T O R");
    block(dc,184,19,1,29,RULE);
    BOOL offline=!busy && !offer.version;
    block(dc,789,29,7,7,busy ? GOLD : offline ? DIM : GOOD);
    label(dc,806,23,normal,DIM,busy ? (downloading ? L"Laadin alla" : L"Ühendan…") : offline ? L"Ühenduseta" : L"Ühendatud");
    if (showingLog) {
        label(dc,26,84,title,WHITE,L"Arenduslogi");
        textBox(dc,(RECT){500,82,934,123},normal,DIM,loadingLog ? L"Laadin…" :
            onlineLog ? L"Viimane väljalase" : L"Kohalik koopia",DT_RIGHT);
    } else {
        photo(dc,scenes[slide],24,88,586,360);
        block(dc,48,302,26,3,GOLD);
        label(dc,84,294,small,GOLD,L"AVASTA HIIUMAAD");
        label(dc,46,313,heading,WHITE,places[slide]);
        label(dc,48,367,normal,WHITE,captions[slide]);
        for (int i=0;i<3;i++) block(dc,48+31*i,413,25,4,slide==i ? GOLD : DIM);
        label(dc,636,90,title,WHITE,L"Uudised");
        textBox(dc,(RECT){783,86,934,124},normal,DIM,onlineLog ? L"Arenduslogi" : L"Kohalik logi",DT_RIGHT);
    }
    block(dc,0,470,WIDTH,98,PANEL);
    block(dc,0,470,WIDTH,1,RULE);
    if (downloading) {
        if (expected) {
            block(dc,0,470,WIDTH,4,RULE);
            block(dc,0,470,(int)((uint64_t)received*WIDTH/expected),4,GOLD);
            swprintf(text,128,L"%.1f / %.1f MB     %u%%",received/1048576.0,expected/1048576.0,
                (unsigned)((uint64_t)received*100/expected));
        } else swprintf(text,128,L"%.1f MB",received/1048576.0);
    } else if (installed) {
        formatVersion(tag,installed);
        swprintf(text,128,L"Paigaldatud   %ls",tag);
    } else wcscpy(text,L"Mäng on paigaldamata");
    label(dc,26,493,bold,WHITE,text);
    if (!busy && offer.version > installed) {
        formatVersion(tag,offer.version);
        swprintf(text,128,L"%ls  %ls",statusText,tag);
    } else wcscpy(text,statusText);
    textBox(dc,(RECT){26,520,476,546},normal,DIM,text,DT_LEFT);
}

static LRESULT CALLBACK hover(HWND h,UINT msg,WPARAM wp,LPARAM lp,UINT_PTR id,DWORD_PTR data) {
    (void)id; (void)data;
    if (msg==WM_MOUSEMOVE && hot!=h) {
        TRACKMOUSEEVENT track={sizeof(track),TME_LEAVE,h,0};
        TrackMouseEvent(&track);
        hot=h;
        InvalidateRect(h,NULL,FALSE);
    } else if (msg==WM_MOUSELEAVE && hot==h) {
        hot=NULL;
        InvalidateRect(h,NULL,FALSE);
    } else if (msg==WM_SETCURSOR) {
        SetCursor(LoadCursorW(NULL,IDC_HAND));
        return TRUE;
    }
    return DefSubclassProc(h,msg,wp,lp);
}

static HWND button(int id,const WCHAR *s,int x,int y,int w,int h) {
    HWND item=CreateWindowW(L"BUTTON",s,WS_VISIBLE|WS_CHILD|WS_TABSTOP|BS_OWNERDRAW,
        x,y,w,h,window,(HMENU)(INT_PTR)id,NULL,NULL);
    SetWindowSubclass(item,hover,1,0);
    return item;
}

static void drawButton(DRAWITEMSTRUCT *d) {
    int id=d->CtlID;
    RECT r=d->rcItem;
    HDC dc=d->hDC;
    BOOL over=hot==d->hwndItem || (d->itemState & ODS_SELECTED);
    BOOL off=d->itemState & ODS_DISABLED;
    WCHAR s[80];
    GetWindowTextW(d->hwndItem,s,80);
    if (id>=STORY && id<STORY+3) {
        int i=id-STORY;
        block(dc,0,0,r.right,r.bottom,over ? CELL : PANEL);
        photo(dc,thumbs[i],12,13,87,64);
        label(dc,113,19,small,GOLD,section[i]);
        textBox(dc,(RECT){113,37,278,70},medium,WHITE,news[i],DT_LEFT);
        label(dc,277,30,bold,DIM,L"›");
    } else if (id==PLAY || id==UPDATE) {
        BOOL primary=(id==UPDATE)==(downloading || !installed || offer.version>installed);
        block(dc,0,0,r.right,r.bottom,off ? CELL : primary ? (over ? RGB(255,215,106) : GOLD) : over ? RULE : CELL);
        textBox(dc,r,primary ? bold : normal,off ? DIM : primary ? BG : WHITE,s,DT_CENTER);
    } else {
        BOOL active=id==(showingLog ? LOG_BUTTON : HOME);
        BOOL arrow=id==PREV || id==NEXT;
        block(dc,0,0,r.right,r.bottom,over ? RULE : arrow ? CELL : PANEL);
        textBox(dc,r,arrow ? title : medium,active ? GOLD : over || arrow ? WHITE : DIM,s,DT_CENTER);
        if (active) block(dc,12,r.bottom-3,r.right-24,3,GOLD);
    }
    if (d->itemState & ODS_FOCUS) DrawFocusRect(dc,&r);
}
static void page(BOOL log,int topic) {
    showingLog=log;
    for (int i=0;i<2;i++) ShowWindow(arrows[i],log ? SW_HIDE : SW_SHOW);
    for (int i=0;i<3;i++) ShowWindow(stories[i],log ? SW_HIDE : SW_SHOW);
    ShowWindow(logView,log ? SW_SHOW : SW_HIDE);
    if (log) {
        int line=0;
        if (topic>=0) {
            int len=GetWindowTextLengthW(logView);
            WCHAR *text=calloc((size_t)len+1,sizeof(WCHAR));
            if (text) {
                GetWindowTextW(logView,text,len+1);
                WCHAR *at=wcsstr(text,section[topic]);
                if (at) line=(int)(at-text);
                free(text);
            }
        }
        SendMessageW(logView,EM_SETSEL,line,line);
        SendMessageW(logView,EM_LINESCROLL,0,
            SendMessageW(logView,EM_LINEFROMCHAR,line,0)-SendMessageW(logView,EM_GETFIRSTVISIBLELINE,0,0));
    }
    RedrawWindow(window,NULL,NULL,RDW_INVALIDATE|RDW_ALLCHILDREN);
}
