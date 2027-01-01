#ifndef HIU_MANIFEST
#define HIU_MANIFEST
#include <stdint.h>
#include <string.h>

typedef struct {
    uint64_t version;
    unsigned char hash[32];
} Release;

static int hexDigit(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    return -1;
}

// release.yml adds the versioned ZIP to the external SHA256SUMS.txt.
static int parseRelease(const char *text, Release *out) {
    int game = 0, archive = 0;
    Release r = {0};
    while (*text) {
        size_t len = strcspn(text, "\r\n");
        if (len <= 66 || text[64] != ' ' || text[65] != ' ') return 0;
        unsigned char hash[32];
        for (int i = 0; i < 32; ++i) {
            int a = hexDigit(text[2*i]), b = hexDigit(text[2*i+1]);
            if (a < 0 || b < 0) return 0;
            hash[i] = (unsigned char)(16*a+b);
        }
        const char *name = text + 66, *end = text + len;
        if (len == 77 && !memcmp(name, "Hiiumaa.exe", 11)) {
            if (game++) return 0;
            memcpy(r.hash, hash, 32);
        } else if (len > 75 && !memcmp(name, "Hiiumaa-v", 9)) {
            if (archive++) return 0;
            const char *p = name + 9;
            for (int i = 0; i < 3; ++i) {
                unsigned n = 0;
                const char *start = p;
                while (p < end && *p >= '0' && *p <= '9') {
                    n = 10*n + (*p++ - '0');
                    if (n > 65535) return 0;
                }
                if (p == start || (p-start > 1 && *start == '0') || p == end || *p++ != '.') return 0;
                r.version = (r.version << 16) | n;
            }
            if (end-p != 3 || memcmp(p, "zip", 3)) return 0;
        }
        text = end + strspn(end, "\r\n");
    }
    if (!game || !archive || r.version < 0x100020000ULL) return 0;
    *out = r;
    return 1;
}
#endif
