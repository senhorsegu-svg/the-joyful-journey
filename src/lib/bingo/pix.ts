function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function field(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

function sanitize(value: string, max: number): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 .-]/g, "")
    .trim()
    .slice(0, max);
}

/**
 * Monta o payload "Copia e Cola" (BR Code) de um PIX estático.
 */
export function buildPixPayload(options: {
  pixKey: string;
  receiverName: string;
  amount: number;
  city?: string;
  reference?: string;
}): string {
  const { pixKey, receiverName, amount } = options;
  const merchant = field("00", "BR.GOV.BCB.PIX") + field("01", pixKey.trim());
  const reference = sanitize(options.reference ?? "BINGO", 25) || "BINGO";

  const payload =
    field("00", "01") +
    field("26", merchant) +
    field("52", "0000") +
    field("53", "986") +
    field("54", amount.toFixed(2)) +
    field("58", "BR") +
    field("59", sanitize(receiverName, 25) || "RECEBEDOR") +
    field("60", sanitize(options.city ?? "SAO PAULO", 15) || "BRASIL") +
    field("62", field("05", reference)) +
    "6304";

  return payload + crc16(payload);
}
