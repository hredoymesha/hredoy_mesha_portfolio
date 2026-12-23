/** One piece of the chat assistant's knowledge: a fact group shown on the site, with the address it came from. */
export interface KnowledgeChunk {
  id: string;
  title: string;
  section: string;
  lang: 'en' | 'bn';
  text: string;
  url: string;
}
