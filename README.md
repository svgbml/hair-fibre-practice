# Haren en Vezels Oefenen

Oefen met haren en vezels onder een nagebootste microscoop: meet het merg, lees interferentiekleuren af en vergelijk een spoor met referentiemateriaal. Elk antwoord wordt meteen nagekeken, met uitleg.

*English: practise recognising and comparing hairs and textile fibres under a simulated microscope, with an answer key for every exercise. Use the English button at the top right.*

![Een spoor en een referentievezel naast elkaar in de vergelijkingsmicroscoop](docs/vergelijken.png)

**Alle beelden zijn door het programma getekend. Er zitten geen echte haren, vezels of zaken in.**

## Gebruiken

1. Download `Hair-Fibre-Practice.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Kies bovenaan *Haar*, *Vezel* of *Vergelijken*.

Installeren is niet nodig.

## Wat het kan

- **Haar:** meet de mergindex, bepaal of de haar van een mens of dier is en waar hij vandaan komt. Bij mensenharen bepaal je ook de groeifase uit de wortel. Je kiest zelf doorvallend licht, schubafdruk, dwarsdoorsnede of wortel.
- **Vezel:** katoen, vlas, wol, zijde, polyester, nylon, acryl en viscose. Je draait de vezel tussen gekruiste polarisatoren, schat de dubbele breking en bepaalt het teken met een lambdaplaatje.
- **Vergelijken:** links het spoor, rechts vijf referenties. Je beoordeelt kenmerken en trekt een conclusie. Soms is het spoor te slecht voor een conclusie, en soms ziet een andere bron er hetzelfde uit.
- **Drie niveaus** en **codes:** een code zoals `V2-0013` geeft altijd dezelfde oefening, zodat je die kunt delen.

![Een vezel tussen gekruiste polarisatoren met lambdaplaatje](docs/vezel.png)

## Hoe de beelden ontstaan

Elke haar of vezel bestaat uit getallen: dikte, merg, pigment, schubben, doorsnede en dubbele breking. Het programma tekent daar de beelden uit, dus het antwoord staat vast. De interferentiekleuren zijn berekend uit gangverschil, stand en het spectrum van wit licht.

## Waar je op moet letten

- Dit is oefenmateriaal, geen opleiding tot deskundige. Gebruik het niet voor zaken.
- De beelden zijn schematisch. Echte haren van één dier of persoon verschillen meer.
- Haarvergelijking is omstreden. In een controle van de FBI bevatte de getuigenis in 257 van 268 rechtszaken onjuiste uitspraken ([Innocence Project, 2015](https://innocenceproject.org/news/fbi-testimony-on-microscopic-hair-analysis-contained-errors-in-at-least-90-of-cases-in-ongoing-review/)).
- Eigen keuzes: een mergindex telt als goed binnen 0,10, en de grenzen van de klassen voor dubbele breking zijn 0,015 en 0,1.
- Niet met een bron gecontroleerd: de dubbele breking van vlas, zijde en acryl, bijna alle diktes, de vormen van de doorsneden van kunstvezels en het uiterlijk van de wortels in de drie groeifasen.
- Afkomst volgens oude indelingen in mensenrassen, geverfd haar, haarpunten en andere diersoorten zitten er niet in.
- Getest in Chromium, op computerformaat en telefoonformaat. Niet getest in Firefox en Safari, en niet beoordeeld door een deskundige.

## Internet en updates

Alles gebeurt op je eigen apparaat; ook je resultaten blijven daar. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Bronnen

- FBI (1977), [Microscopy of Hairs](https://www.ojp.gov/pdffiles1/Digitization/78957NCJRS.pdf); FBI (2004), [Microscopy of Hair, Part II: Animal Hairs](https://corpora.tika.apache.org/base/docs/govdocs1/642/642644.html); Deedrick (2000), [Hair Evidence](https://www.lkouniv.ac.in/site/writereaddata/siteContent/202004131508037738gaurav_mishra_anthro_Fbi_hair_analysis.pdf)
- Houck en Budowle (2002), [Correlation of Microscopic and Mitochondrial DNA Hair Comparisons](https://ojp.gov/ncjrs/virtual-library/abstracts/correlation-microscopic-and-mitochondrial-dna-hair-comparisons)
- FBI (2024), [Forensic Fiber Examinations](https://fbilabqsd.fbi.gov/file-repository/trace-evidence/hrfbr-405-07-forensic-fiber-examinations.pdf); SWGMAT (2011), [Microscopy of Textile Fibers](https://www.asteetrace.org/static/images/pdf/04%20Microscopy%20Chapter%20(2011%20Update).pdf)
- Dubbele breking: [Society of Dyers and Colourists](https://sdc.org.uk/wp-content/uploads/2026/01/Optical-Properties-of-Fibres_SDCPhysioChemCol-2.pdf) en [Textile Study Center](https://textilestudycenter.com/fiber-birefringence/)

## Voor ontwikkelaars

JavaScript in één HTML-bestand, omdat je er dan zonder installatie mee kunt oefenen, ook op een telefoon. Er zijn geen dependencies. `micro.js` tekent de beelden, `exercise.js` maakt en scoort de oefeningen en `app.js` is het scherm. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter).

```
node --test       # tests
node build.js     # maakt dist/Hair-Fibre-Practice.html
node look.js      # maakt de oefeningen in een browser en bewaart schermafbeeldingen (heeft Playwright nodig)
```

Een wijziging in `micro.js` of `exercise.js` kan bestaande codes een andere oefening geven.

Nieuwe versie uitbrengen: verhoog `version` in `tool.js`, schrijf in `notes.md` wat er nieuw is en start bij *Actions* de workflow *Release*. Die maakt de release en zet het programma op de branch `program`, waar de updater kijkt.
