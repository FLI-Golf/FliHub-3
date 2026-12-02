export const COURSE_NAME_MINIMUM = 3;

/** Courses are created with at least three non-space characters. */
export function courseNameTooShort(name: string): boolean {
	return name.trim().length < COURSE_NAME_MINIMUM;
}
