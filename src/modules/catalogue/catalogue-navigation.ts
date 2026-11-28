import { catalogueNames, type CatalogueKind } from '../../../shared/catalogue/catalogue.contracts';
export function catalogueListPath(kind: CatalogueKind) {
  return '/catalogue/' + (kind === 'multi-day-categories' ? 'multi-day-tours' : kind);
}
export function catalogueSectionName(kind: CatalogueKind): [string, string] {
  return kind === 'multi-day-categories'
    ? ['Multi-Day Tours', 'الرحلات متعددة الأيام']
    : catalogueNames[kind];
}
