# Where the citation styles come from

The CSL files in `styles/` are from the official [Citation Style Language styles repository](https://github.com/citation-style-language/styles):

- `apa.csl`: APA Style, 7th edition
- `modern-language-association.csl`: MLA Handbook, 9th edition
- `chicago-author-date.csl`: Chicago Manual of Style, 17th edition, author-date
- `chicago-notes.csl`: Chicago Manual of Style, 17th edition, notes and bibliography
- `ieee.csl`: IEEE Reference Guide
- `vancouver.csl`: the Taylor & Francis / National Library of Medicine Vancouver variant

`locales/locales-en-US.xml` is the U.S. English locale from the official CSL locales repository.

The styles and the locale are distributed under [Creative Commons Attribution-ShareAlike 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Their original metadata, authors, links and rights notices are kept in the XML. I do not claim these files as my own.

The citation processor is `citeproc-py` 0.11.1, under the BSD 3-Clause licence. Its own project lists the CSL features it does not support; see [the CiteCraft notes](../../docs/citecraft.md). The other Python packages and their licences are listed in the package metadata. Check each licence before you pass a bundled copy on.
