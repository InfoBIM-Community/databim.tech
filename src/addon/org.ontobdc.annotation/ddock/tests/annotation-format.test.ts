import { describe, expect, it } from 'vitest';
import { annotationGroupsOf, groupLabel, isClosed } from '@/addon/org.ontobdc.annotation/ddock/adapter/annotation-format';

const response = {
  content: {
    groups: [
      {
        id: 'Issue',
        labels: { 'pt-BR': 'Pendência', EN: 'Issue' },
        annotations: [
          { global_id: 'urn:uuid:1', title: 'Crack in the\nwall', text: 'Seen on site', related_documents: ['a/photo.jpg', ''] },
          { global_id: 'urn:uuid:2', title: 'Fixed', completed_at: '2026-10-06T10:00:00' },
          { title: 'no id, skipped' },
        ],
      },
      { id: 'Note', labels: {}, annotations: [] },
    ],
  },
};

describe('annotation listing', () => {
  it('reads the groups, their labels by language and their annotations', () => {
    const groups = annotationGroupsOf(response);
    expect(groups?.map((group) => group.id)).toEqual(['Issue', 'Note']);
    expect(groups?.[0].labels).toEqual({ 'pt-br': 'Pendência', en: 'Issue' });
    expect(groups?.[0].items).toHaveLength(2);
    expect(groups?.[0].items[0]).toMatchObject({ id: 'urn:uuid:1', title: 'Crack in thewall', related: ['a/photo.jpg'] });
    expect(groups?.[1].labels).toEqual({ en: 'Note' });
  });

  it('tells a closed annotation by its completed_at', () => {
    const [open, closed] = annotationGroupsOf(response)![0].items;
    expect(isClosed(open)).toBe(false);
    expect(isClosed(closed)).toBe(true);
  });

  it('rejects an answer that is not a listing', () => {
    expect(annotationGroupsOf(null)).toBeNull();
    expect(annotationGroupsOf({ content: {} })).toBeNull();
    expect(annotationGroupsOf({ content: { groups: [{ labels: {} }] } })).toBeNull();
  });

  it('names a group in the language of the locale, else its language, else English', () => {
    const group = annotationGroupsOf(response)![0];
    expect(groupLabel(group, 'pt-BR')).toBe('PENDÊNCIA');
    expect(groupLabel(group, 'es-ES')).toBe('ISSUE');
  });
});
