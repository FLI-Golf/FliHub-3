export function printExactDisclosure(session) {
	console.log('Exact disclosure JSON');
	console.log(session.disclosure);
	console.log('\nExact fixture request JSON');
	console.log(session.request);
	console.log('\nFixture request SHA-256');
	console.log(session.requestDigest);
}

export function approvalPrompt({ title, scope, digestLabel, digest, command }) {
	console.log(`\n${title}\n${scope}`);
	console.log(`\n${digestLabel}\n${digest}`);
	console.log(`\nCopy and paste this full line into the prompt below\n${command} ${digest}`);
	console.log(
		'Press Enter on an empty prompt to cancel. If the review expires, restart this preview and review the new disclosure.'
	);
	return 'Input> ';
}
