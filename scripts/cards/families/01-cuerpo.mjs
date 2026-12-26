import { bodyParts, muscles, skeleton } from '../body.mjs';
import { R } from '../draw.mjs';

const box = [-500, -22, 1000, 896];
const on = (draw) => () => R(-500, -22, 1000, 896, 0, '#fff') + draw();
export default [{
  id: 'cuerpo', group: 'yo', title: 'El cuerpo humano | The human body | Le corps humain | Der menschliche Körper | Het menselijk lichaam', thumb: [-170, -30, 340, 221],
  drawings: [
    { id: 'cuerpo-partes', title: 'Partes', box, draw: on(bodyParts), words: `
hair|el pelo|hair|les cheveux|die Haare|het haar|L,20|-30,8
Tengo el pelo corto.|I have short hair.|J'ai les cheveux courts.|Ich habe kurze Haare.|Ik heb kort haar.
eye|el ojo|eye|l'œil|das Auge|het oog|L,72|-22,82
Cierra un ojo.|Close one eye.|Ferme un œil.|Mach ein Auge zu.|Doe één oog dicht.
nose|la nariz|nose|le nez|die Nase|de neus|L,124|-5,102
Me pica la nariz.|My nose is itchy.|J'ai le nez qui gratte.|Meine Nase juckt.|Mijn neus jeukt.
neck|el cuello|neck|le cou|der Hals|de nek|L,178|-16,160
La jirafa tiene el cuello largo.|The giraffe has a long neck.|La girafe a un long cou.|Die Giraffe hat einen langen Hals.|De giraf heeft een lange nek.
arm|el brazo|arm|le bras|der Arm|de arm|L,312|-124,312
Levanta el brazo.|Raise your arm.|Lève le bras.|Heb den Arm.|Til je arm op.
hand|la mano|hand|la main|die Hand|de hand|L,440|-186,478
Dame la mano.|Give me your hand.|Donne-moi la main.|Gib mir die Hand.|Geef me je hand.
leg|la pierna|leg|la jambe|das Bein|het been|L,690|-60,690
Se ha roto la pierna.|She has broken her leg.|Elle s'est cassé la jambe.|Sie hat sich das Bein gebrochen.|Ze heeft haar been gebroken.
toes|los dedos del pie|toes|les orteils|die Zehen|de tenen|L,846|-62,848
Tengo los dedos del pie fríos.|My toes are cold.|J'ai froid aux orteils.|Meine Zehen sind kalt.|Mijn tenen zijn koud.
head|la cabeza|head|la tête|der Kopf|het hoofd|R,20|34,14
Me duele la cabeza.|My head hurts.|J'ai mal à la tête.|Mein Kopf tut weh.|Mijn hoofd doet pijn.
ear|la oreja|ear|l'oreille|das Ohr|het oor|R,72|59,86
El conejo mueve una oreja.|The rabbit moves one ear.|Le lapin bouge une oreille.|Das Kaninchen bewegt ein Ohr.|Het konijn beweegt één oor.
mouth|la boca|mouth|la bouche|der Mund|de mond|R,124|12,121
Abre la boca.|Open your mouth.|Ouvre la bouche.|Mach den Mund auf.|Doe je mond open.
shoulder|el hombro|shoulder|l'épaule|die Schulter|de schouder|R,178|108,196
Lleva la mochila al hombro.|He carries the bag on his shoulder.|Il porte le sac sur l'épaule.|Er trägt die Tasche über der Schulter.|Hij draagt de tas over zijn schouder.
chest|el pecho|chest|la poitrine|die Brust|de borst|R,240|44,262
Pon la mano en el pecho.|Put your hand on your chest.|Mets la main sur la poitrine.|Leg die Hand auf die Brust.|Leg je hand op je borst.
elbow|el codo|elbow|le coude|der Ellbogen|de elleboog|R,320|133,334
Dobla el codo.|Bend your elbow.|Plie le coude.|Beug den Ellbogen.|Buig je elleboog.
stomach|la barriga|stomach|le ventre|der Bauch|de buik|R,386|36,384
Me duele la barriga.|My stomach hurts.|J'ai mal au ventre.|Mein Bauch tut weh.|Mijn buik doet pijn.
fingers|los dedos de la mano|fingers|les doigts|die Finger|de vingers|R,560|203,530
Cuenta con los dedos.|Count on your fingers.|Compte sur tes doigts.|Zähl mit den Fingern.|Tel op je vingers.
knee|la rodilla|knee|le genou|das Knie|de knie|R,628|46,628
Me he hecho daño en la rodilla.|I hurt my knee.|Je me suis fait mal au genou.|Ich habe mir am Knie wehgetan.|Ik heb mijn knie bezeerd.
foot|el pie|foot|le pied|der Fuß|de voet|R,800|46,818
Salta con un pie.|Hop on one foot.|Saute sur un pied.|Hüpf auf einem Fuß.|Spring op één voet.` },
    { id: 'cuerpo-huesos', title: 'Huesos', box, draw: on(skeleton), words: `
skull|el cráneo|skull|le crâne|der Schädel|de schedel|L,30|-30,40
El cráneo protege el cerebro.|The skull protects the brain.|Le crâne protège le cerveau.|Der Schädel schützt das Gehirn.|De schedel beschermt de hersenen.
jaw|la mandíbula|jaw|la mâchoire|der Kiefer|de kaak|L,112|-30,134
Movemos la mandíbula al masticar.|We move our jaw when we chew.|On bouge la mâchoire pour mâcher.|Beim Kauen bewegen wir den Kiefer.|We bewegen onze kaak als we kauwen.
collarbone|la clavícula|collarbone|la clavicule|das Schlüsselbein|het sleutelbeen|L,172|-50,198
Se rompió la clavícula al caerse.|He broke his collarbone when he fell.|Il s'est cassé la clavicule en tombant.|Er hat sich beim Sturz das Schlüsselbein gebrochen.|Hij brak zijn sleutelbeen toen hij viel.
shoulder-blade|el omóplato|shoulder blade|l'omoplate|das Schulterblatt|het schouderblad|L,232|-84,232
El omóplato es un hueso plano.|The shoulder blade is a flat bone.|L'omoplate est un os plat.|Das Schulterblatt ist ein flacher Knochen.|Het schouderblad is een plat bot.
humerus|el húmero|humerus|l'humérus|der Oberarmknochen|het opperarmbeen|L,292|-117,282
El húmero está en el brazo.|The humerus is in the upper arm.|L'humérus est dans le bras.|Der Oberarmknochen ist im Oberarm.|Het opperarmbeen zit in de bovenarm.
spine|la columna|spine|la colonne vertébrale|die Wirbelsäule|de ruggengraat|L,366|-12,388
La columna sostiene el cuerpo.|The spine holds up the body.|La colonne vertébrale soutient le corps.|Die Wirbelsäule stützt den Körper.|De ruggengraat ondersteunt het lichaam.
pelvis|la pelvis|pelvis|le bassin|das Becken|het bekken|L,440|-62,430
La pelvis une la columna con las piernas.|The pelvis joins the spine to the legs.|Le bassin relie la colonne aux jambes.|Das Becken verbindet die Wirbelsäule mit den Beinen.|Het bekken verbindt de ruggengraat met de benen.
femur|el fémur|femur|le fémur|der Oberschenkelknochen|het dijbeen|L,570|-60,550
El fémur es el hueso más largo.|The femur is the longest bone.|Le fémur est l'os le plus long.|Der Oberschenkelknochen ist der längste Knochen.|Het dijbeen is het langste bot.
fibula|el peroné|fibula|le péroné|das Wadenbein|het kuitbeen|L,700|-57,700
El peroné es muy fino.|The fibula is very thin.|Le péroné est très fin.|Das Wadenbein ist sehr dünn.|Het kuitbeen is heel dun.
breastbone|el esternón|breastbone|le sternum|das Brustbein|het borstbeen|R,190|4,250
El esternón está en el centro del pecho.|The breastbone is in the middle of the chest.|Le sternum est au milieu de la poitrine.|Das Brustbein ist in der Mitte der Brust.|Het borstbeen zit midden in de borst.
ribs|las costillas|ribs|les côtes|die Rippen|de ribben|R,262|66,296
Las costillas protegen los pulmones.|The ribs protect the lungs.|Les côtes protègent les poumons.|Die Rippen schützen die Lunge.|De ribben beschermen de longen.
ulna|el cúbito|ulna|le cubitus|die Elle|de ellepijp|R,340|146,388
El cúbito llega hasta el codo.|The ulna reaches the elbow.|Le cubitus va jusqu'au coude.|Die Elle reicht bis zum Ellbogen.|De ellepijp loopt tot de elleboog.
radius|el radio|radius|le radius|die Speiche|het spaakbeen|R,410|166,408
El radio está en el lado del pulgar.|The radius is on the thumb side.|Le radius est du côté du pouce.|Die Speiche ist auf der Daumenseite.|Het spaakbeen zit aan de kant van de duim.
hand-bones|los huesos de la mano|hand bones|les os de la main|die Handknochen|de handbotten|R,540|196,508
Hay 27 huesos de la mano.|There are 27 hand bones.|Il y a 27 os de la main.|Es gibt 27 Handknochen.|Er zijn 27 handbotten.
kneecap|la rótula|kneecap|la rotule|die Kniescheibe|de knieschijf|R,625|46,625
La rótula protege la rodilla.|The kneecap protects the knee.|La rotule protège le genou.|Die Kniescheibe schützt das Knie.|De knieschijf beschermt de knie.
tibia|la tibia|shin bone|le tibia|das Schienbein|het scheenbeen|R,710|39,710
Me di un golpe en la tibia.|I hit my shin bone.|Je me suis cogné le tibia.|Ich habe mir das Schienbein gestoßen.|Ik heb mijn scheenbeen gestoten.
foot-bones|los huesos del pie|foot bones|les os du pied|die Fußknochen|de voetbotten|R,820|50,832
Los huesos del pie son pequeños.|The foot bones are small.|Les os du pied sont petits.|Die Fußknochen sind klein.|De voetbotten zijn klein.` },
    { id: 'cuerpo-musculos', title: 'Músculos', box, draw: on(muscles), words: `
trapezius|el trapecio|trapezius|le trapèze|der Kapuzenmuskel|de monnikskapspier|L,170|-58,190
El trapecio mueve los hombros.|The trapezius moves the shoulders.|Le trapèze fait bouger les épaules.|Der Kapuzenmuskel bewegt die Schultern.|De monnikskapspier beweegt de schouders.
biceps|el bíceps|biceps|le biceps|der Bizeps|de biceps|L,290|-114,296
El bíceps dobla el brazo.|The biceps bends the arm.|Le biceps plie le bras.|Der Bizeps beugt den Arm.|De biceps buigt de arm.
abdominals|los abdominales|abdominals|les abdominaux|die Bauchmuskeln|de buikspieren|L,370|-20,345
Entreno los abdominales.|I train my abdominals.|Je muscle mes abdominaux.|Ich trainiere meine Bauchmuskeln.|Ik train mijn buikspieren.
adductors|los aductores|adductors|les adducteurs|die Adduktoren|de adductoren|L,560|-20,530
Los aductores juntan las piernas.|The adductors bring the legs together.|Les adducteurs rapprochent les jambes.|Die Adduktoren ziehen die Beine zusammen.|De adductoren brengen de benen naar elkaar.
calf|el gemelo|calf|le mollet|der Wadenmuskel|de kuitspier|L,692|-26,692
Me ha dado un tirón en el gemelo.|I've pulled my calf.|Je me suis froissé le mollet.|Ich habe mir den Wadenmuskel gezerrt.|Ik heb mijn kuitspier verrekt.
masseter|el masetero|masseter|le masséter|der Kaumuskel|de kauwspier|R,100|41,112
El masetero sirve para masticar.|The masseter is for chewing.|Le masséter sert à mâcher.|Der Kaumuskel ist zum Kauen da.|De kauwspier is om te kauwen.
deltoid|el deltoides|deltoid|le deltoïde|der Deltamuskel|de deltaspier|R,186|102,212
El deltoides levanta el brazo.|The deltoid lifts the arm.|Le deltoïde lève le bras.|Der Deltamuskel hebt den Arm.|De deltaspier tilt de arm op.
pectorals|los pectorales|pectorals|les pectoraux|die Brustmuskeln|de borstspieren|R,250|48,248
Nadar fortalece los pectorales.|Swimming strengthens the pectorals.|Nager renforce les pectoraux.|Schwimmen stärkt die Brustmuskeln.|Zwemmen versterkt de borstspieren.
obliques|los oblicuos|obliques|les obliques|der schräge Bauchmuskel|de schuine buikspieren|R,325|62,336
Los oblicuos giran el tronco.|The obliques turn the trunk.|Les obliques font tourner le tronc.|Die schrägen Bauchmuskeln drehen den Rumpf.|De schuine buikspieren draaien de romp.
forearm|el antebrazo|forearm muscles|l'avant-bras|die Unterarmmuskeln|de onderarmspieren|R,405|158,386
Los músculos del antebrazo mueven los dedos.|The forearm muscles move the fingers.|Les muscles de l'avant-bras font bouger les doigts.|Die Unterarmmuskeln bewegen die Finger.|De onderarmspieren bewegen de vingers.
quadriceps|el cuádriceps|quadriceps|le quadriceps|der Quadrizeps|de quadriceps|R,560|56,556
Usamos el cuádriceps para correr.|We use the quadriceps to run.|On utilise le quadriceps pour courir.|Zum Laufen brauchen wir den Quadrizeps.|We gebruiken de quadriceps om te rennen.
shin-muscle|el tibial anterior|shin muscle|le tibial antérieur|der Schienbeinmuskel|de scheenbeenspier|R,700|52,700
El tibial anterior levanta el pie.|The shin muscle lifts the foot.|Le tibial antérieur lève le pied.|Der Schienbeinmuskel hebt den Fuß.|De scheenbeenspier tilt de voet op.` },
  ],
}];
