const std = @import("std");

fn add(a: i32, b: i32) i32 {
    return a + b;
}

pub fn main() void {
    const birth_year: i32 = 1990;
    var current_year: i32 = 2026;

    // TODO 1: 把 birth_year - birth_year 换成 current_year - birth_year。
    const age: i32 = birth_year - birth_year;
    std.debug.print("age = {d}\n", .{age});

    // TODO 2: 把 0 换成 add(3, 4)。
    const sum: i32 = 0;
    std.debug.print("sum = {d}\n", .{sum});

    current_year += 1;
    std.debug.print("next year = {d}\n", .{current_year});
}
