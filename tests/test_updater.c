#include "../updater/manifest.h"
#include <assert.h>

#define HASH "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789"
#define GAME HASH "  Hiiumaa.exe\n"
#define ZIP HASH "  Hiiumaa-v1.2.0.zip\r\n"
int main(void) {
    Release r;
    assert(parseRelease(GAME HASH "  Hiiumaa.html\n" ZIP, &r));
    assert(r.version == 0x100020000ULL && r.hash[0] == 171 && r.hash[31] == 137);
    assert(parseRelease(HASH "  Hiiumaa-v1.10.1.zip\n" GAME, &r));
    assert(r.version == 0x1000a0001ULL);
    assert(!parseRelease(GAME GAME ZIP, &r));
    assert(!parseRelease(GAME ZIP ZIP, &r));
    assert(!parseRelease(GAME, &r));
    assert(!parseRelease(ZIP, &r));
    assert(!parseRelease(GAME HASH "  Hiiumaa-v1.0.0.zip", &r));
    assert(!parseRelease(GAME HASH "  Hiiumaa-v1.2.0/../x.zip", &r));
    assert(!parseRelease(GAME HASH "  Hiiumaa-v1.65536.0.zip", &r));
    assert(!parseRelease(GAME HASH "  Hiiumaa-v1.02.0.zip", &r));
    assert(!parseRelease("z" GAME ZIP, &r));
    assert(!parseRelease("", &r));
}
