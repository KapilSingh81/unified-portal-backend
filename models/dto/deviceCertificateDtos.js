export function certificateUploadDto(body) {
    const raw = body?.fk_ar_id;
    if ((typeof raw !== "string" || !/^\d+$/.test(raw)) &&
        (typeof raw !== "number" || !Number.isSafeInteger(raw))) throw new TypeError("Invalid fk_ar_id.");
    const id = BigInt(raw);
    if (id < 1n || id > 9223372036854775807n) throw new TypeError("Invalid fk_ar_id.");
    const files = Object.fromEntries(["backend_certificate", "vahan_certificate"].map((key) => {
        const encoded = body[key + "_upload"];
        const name = body[key];
        if (encoded != null && encoded !== "") {
            if (typeof encoded !== "string" || encoded.length > 7_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
                throw new TypeError(`Invalid ${key} image.`);
            }
            const bytes = Buffer.from(encoded,"base64");
            if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff ||
                bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) throw new TypeError(`${key} must be a JPEG image.`);
            return [key, { bytes }];
        }
        if (name != null && (typeof name !== "string" || !/^[\w.-]+\.jpe?g$/i.test(name))) {
            throw new TypeError(`Invalid ${key} filename.`);
        }
        return [key,{ name: name ?? null }];
    }));
    return { id, files };
}
