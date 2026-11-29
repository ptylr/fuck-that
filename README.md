# Fuck That!

A sweary seven-day golf-weather site at https://fuckthat.golf/, operated by Sevalor Ltd. The current directory contains 2,723 mapped UK outdoor golf venues and 2,933 saveable layouts. Community map coverage can contain omissions, closures or layout errors.

Serve this directory over HTTP or HTTPS. Browser JavaScript requests current weather for the selected course or visible shortlist. Saved clubs and an optional approximate area stay in the visitor's browser. Every club and named layout has a normal document URL. Optional Google Analytics loads only after acceptance.

Scores combine weather and Field Factor. W = (100 − weather quality) ÷ 10; T = min(1, (10 − W) ÷ 5); final = W + 0.75 × (Field Factor − 5) × T, limited to 0–10 and rounded once. Field Factor 5 is neutral; 6 is the default where no course-specific assessment is established. Higher Field Factor means more of a field. Weather quality weights wind 35%, rain 35%, temperature 15% and feels-like temperature 15%. Scores 0–4.9: Great; 5–7.9: Questionable; 8–10: Fuck That!. At least two model forecasts predicting severe conditions impose a 9.5 minimum. This does not establish whether a course is open or safe; check official warnings and the club.

Club locations: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Forecasts: [Open-Meteo](https://open-meteo.com/), generally [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); UK Met Office data and derived blends/scores containing it: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Our baseline Field Factor values are open to challenge at info@sevalor.co. Future accounts and personal Field Factor values are planned, not available. No BBC feeds or third-party course photographs are used.

See [Data & privacy](https://fuckthat.golf/data-and-privacy/) for source notices, catalogue availability, storage and Analytics choices, and the public contact info@sevalor.co. GitHub Pages serves this static directory from main; there is no application server or API credential in the site.
