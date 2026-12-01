import assert from 'node:assert/strict';
import { test } from 'node:test';
import { courseNameTooShort } from '../src/lib/courses/name.ts';

// The same trimmed minimum disables the Create course button and rejects
// the createCourse action before any PocketBase write.
test('course creation stays blocked until three trimmed characters are typed', () => {
	for (const name of ['', '   ', 'a', 'ab', ' ab ', '\tZ\t']) {
		assert.equal(courseNameTooShort(name), true, JSON.stringify(name));
	}
	for (const name of ['abc', ' abc ', 'Pebble Beach']) {
		assert.equal(courseNameTooShort(name), false, JSON.stringify(name));
	}
	// Removing a character from an enabled name blocks creation again.
	const typed = 'abc';
	assert.equal(courseNameTooShort(typed), false);
	assert.equal(courseNameTooShort(typed.slice(0, -1)), true);
});
