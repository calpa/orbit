// OpenAI emits one JSON data line per event. HTTP frame boundaries are arbitrary.
export async function* events(response: Response) {
	if (!response.body) throw Error("Missing stream");
	let buffer = "";
	for await (const chunk of response.body.pipeThrough(
		new TextDecoderStream(),
	)) {
		buffer += chunk;
		if (buffer.length > 1048576) throw Error("Oversized stream event");
		let end = buffer.indexOf("\n");
		while (end !== -1) {
			const line = buffer.slice(0, end).trim();
			buffer = buffer.slice(end + 1);
			if (line.startsWith("data:")) {
				const data = line.slice(5).trim();
				if (data === "[DONE]") return;
				yield JSON.parse(data);
			}
			end = buffer.indexOf("\n");
		}
	}
	throw Error("Truncated stream");
}
