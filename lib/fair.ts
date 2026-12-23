import type { Finding } from './analyzer';
import { isFrench } from './language';

/** Ready-made fairer wording for each kind of clause, so that a review is useful without AI. */
const FAIR: Record<string, { en: string; fr: string }> = {
  indemnity: { en: 'Each party covers the other for direct damage it causes, up to the fees paid in the last twelve months.', fr: 'Chaque partie répond envers l\'autre des dommages directs qu\'elle cause, dans la limite des sommes payées au cours des douze derniers mois.' },
  unlimited: { en: 'Each party is liable for direct losses only, up to the fees paid in the last twelve months.', fr: 'Chaque partie ne répond que des dommages directs, dans la limite des sommes payées au cours des douze derniers mois.' },
  unilateral: { en: 'Any change to this agreement, including the scope and the fees, needs the written agreement of both parties.', fr: 'Toute modification du contrat, y compris du périmètre et du prix, nécessite l\'accord écrit des deux parties.' },
  noncompete: { en: 'During this agreement, the parties tell each other about any work for a direct competitor that could create a conflict.', fr: 'Pendant la durée du contrat, chaque partie informe l\'autre de tout travail pour un concurrent direct pouvant créer un conflit.' },
  penalty: { en: 'If a delivery is late, the parties first agree on a new date. After a grace period of ten working days, the total reduction cannot exceed 5% of the fees for that delivery.', fr: 'En cas de retard, les parties conviennent d\'abord d\'une nouvelle date. Après un délai de dix jours ouvrés, la réduction totale ne peut dépasser 5 % du prix de la livraison concernée.' },
  irrevocable: { en: 'This right is granted for the length of this agreement and takes effect once every invoice is paid.', fr: 'Ce droit est accordé pour la durée du contrat et prend effet après paiement de toutes les factures.' },
  renewal: { en: 'This agreement ends on its end date. It continues only if both parties renew it in writing.', fr: 'Le contrat prend fin à son terme. Il ne se poursuit que si les deux parties le renouvellent par écrit.' },
  ip: { en: 'The Client owns the work made under this agreement once every invoice for it is paid. The Contractor keeps the tools and materials made before.', fr: 'Le Client devient propriétaire du travail réalisé dans le cadre du contrat après paiement de toutes les factures. Le Prestataire conserve ses outils et créations antérieurs.' },
  exclusive: { en: 'This agreement is not exclusive: each party is free to work with others.', fr: 'Le présent contrat n\'est pas exclusif : chaque partie reste libre de travailler avec d\'autres.' },
  arbitration: { en: 'The parties first try mediation for thirty days. After that, either party may go to the competent court.', fr: 'Les parties tentent d\'abord une médiation pendant trente jours. Ensuite, chacune peut saisir le tribunal compétent.' },
  waiver: { en: 'Neither party gives up a right under this agreement unless it says so in writing for a specific case.', fr: 'Aucune partie ne renonce à un droit issu du contrat, sauf par écrit et pour un cas précis.' },
  assignment: { en: 'Neither party may transfer this agreement to someone else without the written consent of the other.', fr: 'Aucune partie ne peut céder le contrat à un tiers sans l\'accord écrit de l\'autre.' },
  termination: { en: 'Either party may end this agreement with thirty days of written notice. Work done until then is paid.', fr: 'Chaque partie peut mettre fin au contrat avec un préavis écrit de trente jours. Le travail réalisé jusque-là est payé.' },
  nosolicit: { en: 'For twelve months after this agreement, neither party approaches the other\'s staff who worked on it. Public job offers are allowed.', fr: 'Pendant douze mois après la fin du contrat, aucune partie ne sollicite le personnel de l\'autre ayant travaillé sur le projet. Les offres d\'emploi publiques restent permises.' },
  nosue: { en: 'Each party keeps the right to bring a claim, after thirty days of good-faith talks.', fr: 'Chaque partie garde le droit d\'agir en justice, après trente jours de discussion de bonne foi.' },
  minimum: { en: 'The minimum quantity can be reduced with thirty days of written notice.', fr: 'La quantité minimale peut être réduite avec un préavis écrit de trente jours.' },
  after: { en: 'After this agreement ends, each party returns what belongs to the other within thirty days. Any other help is quoted separately.', fr: 'À la fin du contrat, chaque partie restitue ce qui appartient à l\'autre sous trente jours. Toute autre aide fait l\'objet d\'un devis.' },
  audit: { en: 'The Client may check the records of this agreement once a year, with thirty days of written notice and at its own cost.', fr: 'Le Client peut vérifier les documents liés au contrat une fois par an, avec un préavis écrit de trente jours et à ses frais.' },
  control: { en: 'If one party gets a new owner, it tells the other within thirty days. This agreement continues on the same terms.', fr: 'Si une partie change de propriétaire, elle en informe l\'autre sous trente jours. Le contrat se poursuit aux mêmes conditions.' },
  firstright: { en: 'If the Contractor receives an offer for the same subject, it tells the Client, who has fifteen days to match it. This right ends with this agreement.', fr: 'Si le Prestataire reçoit une offre sur le même objet, il en informe le Client, qui a quinze jours pour s\'aligner. Ce droit prend fin avec le contrat.' },
  warranty: { en: 'The Contractor corrects errors in its work reported within ninety days of delivery. Changes made by others are not covered.', fr: 'Le Prestataire corrige les défauts de son travail signalés dans les quatre-vingt-dix jours suivant la livraison. Les modifications faites par d\'autres ne sont pas couvertes.' },
  liability: { en: 'Each party\'s total liability is limited to the fees paid in the twelve months before the event.', fr: 'La responsabilité totale de chaque partie est limitée aux sommes payées au cours des douze mois précédant l\'événement.' },
};

export { isFrench };

/** Keeps the clause number and title ("4. Indemnity.") in front of the new wording. */
export function fairClause(finding: Finding, french: boolean): string | null {
  const fair = FAIR[finding.id];
  if (!fair || finding.severity === 'low') return null;
  const heading = /^(?:(?:article\s*)?\d+[.)]?\s*)?(?:[\p{Lu}][\p{L}' -]{2,32}[.:]\s+)?/u.exec(finding.excerpt)?.[0] ?? '';
  // "Non-compete" would be the wrong title for its replacement.
  const title = finding.id === 'noncompete' && /\p{L}/u.test(heading) ? heading.replace(/\p{L}.*$/u, french ? 'Autres clients. ' : 'Other clients. ') : heading;
  return title + (french ? fair.fr : fair.en);
}
