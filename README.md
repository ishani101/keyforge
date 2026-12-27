# KeyForge – Password Generator (HTML, CSS, JavaScript)

npm ની જરૂર નથી. `index.html` ને browser માં ખોલો (double-click, અથવા PowerShell માં `start index.html`).

## Features
- Length 4 થી 64 (slider, + / − buttons, અથવા સીધું number લખો). Slider ખસેડો ત્યારે live preview
- Uppercase, Lowercase, Numbers, Symbols ના toggles, અને "Avoid look-alikes" (I l 1 O 0 o કાઢી નાખે)
- પસંદ કરેલા દરેક પ્રકારનો ઓછામાં ઓછો એક અક્ષર password માં હોય જ
- Copy button (અથવા password પર click), show/hide, regenerate
- Strength meter: bits અને crack થવામાં અંદાજિત સમય
- Characters રંગથી અલગ: numbers વાદળી, symbols લીલા
- Recent list: છેલ્લા 8 passwords, ફક્ત ખુલ્લી tab માં (ક્યાંય save થતા નથી)
- Keyboard: `G` નવો password, `C` copy

## Randomization
`crypto.getRandomValues()` (browser નો secure random generator) અને rejection sampling વાપર્યા છે, એટલે દરેક અક્ષરની સરખી શક્યતા રહે છે. `Math.random()` passwords માટે વપરાતું નથી.
