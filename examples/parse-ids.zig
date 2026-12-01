const std = @import("std");

fn parseIds(allocator: std.mem.Allocator, text: []const u8) ![]u16 {
    var ids: std.ArrayList(u16) = .empty;
    defer ids.deinit(allocator);

    var tokens = std.mem.tokenizeScalar(u8, text, ',');
    while (tokens.next()) |token| {
        const id = try std.fmt.parseInt(u16, token, 10);
        try ids.append(allocator, id);
    }

    return ids.toOwnedSlice(allocator);
}

test "parse IDs and propagate an invalid digit" {
    const allocator = std.testing.allocator;
    const ids = try parseIds(allocator, "12,47,91");
    defer allocator.free(ids);

    try std.testing.expectEqualSlices(u16, &.{ 12, 47, 91 }, ids);
    try std.testing.expectError(error.InvalidCharacter, parseIds(allocator, "12,oops"));
}
