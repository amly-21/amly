export const whatsappUrl = "https://wa.me/212614434114";

export function contactUrl(data, copy) {
  const { name, phone, email, subject, reference, message } = data;
  const { greeting, intro, fields, thanks } = copy.chat;
  const details = [
    `👤 ${fields.name} ${name}`,
    `📱 ${fields.phone} ${phone}`,
    email && `📧 ${fields.email} ${email}`,
    `📌 ${fields.subject} ${copy.subjects[subject]}`,
    reference && `📦 ${fields.reference} ${reference}`,
  ]
    .filter(Boolean)
    .join("\n");
  const text = [
    greeting,
    intro,
    details,
    `💬 ${fields.message}\n${message}`,
    thanks,
  ].join("\n\n");
  return whatsappUrl + "?text=" + encodeURIComponent(text);
}
