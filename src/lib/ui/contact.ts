/** Public contact details, shown on the landing, contact and privacy pages. */
export const CONTACT = {
  email: 'ahmedaalii811@gmail.com',
  phoneLabel: '+92 318 5102783',
  phone: '+923185102783',
  linkedin: 'https://www.linkedin.com/in/ahmed-ali-0a91a7420',
} as const;

/** Opens the visitor's own email app with the subject and questions filled in. Nothing is sent by us. */
export function mailto(subject: string, body = ''): string {
  return `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
}

export function whatsappContact(text: string): string {
  return `https://wa.me/${CONTACT.phone.slice(1)}?text=${encodeURIComponent(text)}`;
}
