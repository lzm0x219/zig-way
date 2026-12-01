const std = @import("std");

fn Packet(comptime size: usize) type {
    return [size]u8;
}

test "fixed-size packet" {
    const packet: Packet(4) = "ZIG!".*;
    try std.testing.expectEqual(
        4,
        packet.len,
    );
}
