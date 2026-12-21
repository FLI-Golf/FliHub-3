type Simulation = {
	examples: { keywords: string[]; reply: string }[];
	fallback: string;
};

export function simulatedReply(question: string, { examples, fallback }: Simulation) {
	const words = question.toLowerCase().split(/\W+/);
	return (
		examples.find(({ keywords }) => keywords.some((keyword) => words.includes(keyword)))?.reply ??
		fallback
	);
}
