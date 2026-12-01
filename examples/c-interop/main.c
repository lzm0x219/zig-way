#include <stdio.h>

extern int zig_add(int a, int b);

int main(void) {
    printf("%d\n", zig_add(2, 3));
    return 0;
}
