/** Courses are created with at least three non-space characters. */
export function courseNameTooShort(name: string): boolean {
	return name.trim().length < 3;
}
