export interface Field {
  id: string;
  label: string;
  example: string;
  type?: 'date' | 'number';
}
export interface Template {
  id: string;
  title: string;
  about: string;
  color: 'violet' | 'green' | 'yellow' | 'pink';
  fields: Field[];
  body: string;
}

const you = (label = 'Your name or company'): Field => ({ id: 'you', label, example: 'Alex Sample' });
const them = (label: string, example = 'Example Studio'): Field => ({ id: 'them', label, example });
const start: Field = { id: 'start', label: 'Start date', example: '2027-01-11', type: 'date' };
const law: Field = { id: 'law', label: 'Country whose law applies', example: 'Tunisia' };

/** Short agreements that respect LexiScan's own checks. {field} is filled in by the person. */
export const TEMPLATES: Template[] = [
  {
    id: 'freelance',
    title: 'Freelance services',
    about: 'You do a piece of work for a client.',
    color: 'violet',
    fields: [you(), them('The client'), { id: 'work', label: 'What you deliver', example: 'a website with five pages' }, { id: 'price', label: 'Price', example: '2,400 EUR' }, { id: 'days', label: 'Days to pay', example: '30', type: 'number' }, start, law],
    body: `FREELANCE SERVICES AGREEMENT

This agreement starts on {start} between {them} (the "Client") and {you} (the "Supplier").

1. Scope of work. The Supplier delivers {work}. Anything else is quoted separately.

2. Price and payment. The price is {price}. Each invoice is payable within {days} days of its date. Late amounts carry late payment interest at the highest rate allowed by law.

3. Changes. A change to the work, the price or the dates needs the written agreement of both parties.

4. Ownership. The Client owns the delivered work once every invoice is paid. The Supplier keeps the tools made before and may show the work in a portfolio.

5. Responsibility. Each party's total liability is limited to the price paid under this agreement.

6. Ending it. Either party may end this agreement with 30 days notice in writing. Work done until then is paid.

7. Personal data. Each party handles personal data only for this agreement and in line with data protection law.

8. Law. This agreement is governed by the laws of {law}.`,
  },
  {
    id: 'nda',
    title: 'Non-disclosure',
    about: 'Both sides keep each other’s information secret.',
    color: 'green',
    fields: [you(), them('The other party', 'Tide Labs'), { id: 'reason', label: 'Why you share information', example: 'to discuss a mobile app project' }, { id: 'years', label: 'Years it lasts', example: '2', type: 'number' }, start, law],
    body: `NON-DISCLOSURE AGREEMENT

This agreement starts on {start} between {you} and {them}.

1. Purpose. The parties share information {reason}.

2. Secrecy. Each party keeps the other party's information confidential, and uses it only for this purpose.

3. What is not covered. Information that is public, that a party already knew, or that the law requires it to share.

4. Length. This agreement lasts {years} years. It does not renew by itself.

5. Return. When a party asks, the other party deletes or returns its information within 15 days.

6. Law. This agreement is governed by the laws of {law}.`,
  },
  {
    id: 'partnership',
    title: 'Partnership',
    about: 'Two people or companies run a project together.',
    color: 'yellow',
    fields: [you(), them('Your partner', 'Sam Example'), { id: 'project', label: 'The project', example: 'an online course about data' }, { id: 'share', label: 'Your share of the income, in %', example: '50', type: 'number' }, { id: 'limit', label: 'Largest cost one partner can decide alone', example: '300 EUR' }, start, law],
    body: `PARTNERSHIP AGREEMENT

This agreement starts on {start} between {you} and {them}.

1. The project. The partners run {project} together.

2. Income and costs. {you} receives {share}% of the income and pays the same share of the costs. {them} receives and pays the rest. Income is shared every month.

3. Decisions. Each partner decides alone below {limit}. Everything above that needs both partners.

4. What each partner brings. Each partner keeps what it owned before. What the partners make together belongs to both, in the shares above.

5. Leaving. Either party may leave with 60 days notice in writing. The accounts are settled within 30 days after that.

6. Disagreement. The partners first try mediation for 30 days.

7. Law. This agreement is governed by the laws of {law}.`,
  },
  {
    id: 'photo',
    title: 'Photo licence',
    about: 'A client may use your pictures.',
    color: 'pink',
    fields: [you('Photographer'), them('The client', 'Paper Kite Studio'), { id: 'photos', label: 'The pictures', example: '12 photos of the opening on 9 January 2027' }, { id: 'use', label: 'Where they may be used', example: 'its website and social media' }, { id: 'price', label: 'Price', example: '450 EUR' }, { id: 'years', label: 'Years of use', example: '3', type: 'number' }, start, law],
    body: `PHOTO LICENCE

This licence starts on {start} between {you} (the "Photographer") and {them} (the "Client").

1. The pictures. This licence covers {photos}.

2. Use. The Client may use the pictures on {use} for {years} years. Other uses need a new agreement.

3. Price and payment. The price is {price}, payable within 30 days of the invoice. The licence begins once it is paid.

4. Rights. The Photographer keeps all other rights. The Client shows the name of the Photographer next to the pictures.

5. People in the pictures. The Photographer obtained the consent of the people who can be recognised.

6. Responsibility. Each party's total liability is limited to the price of this licence.

7. Law. This licence is governed by the laws of {law}.`,
  },
];

const nice = (field: Field, value: string) =>
  field.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : value.trim();

/** Empty fields stay visible as [label], so that a gap is never missed. */
export const fillTemplate = (template: Template, values: Record<string, string>) =>
  template.body.replace(/\{(\w+)\}/g, (_, id) => {
    const field = template.fields.find((f) => f.id === id)!;
    return values[id]?.trim() ? nice(field, values[id]) : `[${field.label}]`;
  });
