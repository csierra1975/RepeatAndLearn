import { car, street } from '../scenes.mjs';
import { R } from '../draw.mjs';

export default [{
  id: 'calle', group: 'calle', title: 'La calle | The street | La rue | Die Straße | De straat', thumb: [0, 60, 800, 520],
  drawings: [{ draw: street, words: `
flats|el bloque de pisos|block of flats|l'immeuble|das Wohnhaus|het flatgebouw|93,48
Vivo en un bloque de pisos.|I live in a block of flats.|J'habite dans un immeuble.|Ich wohne in einem Wohnhaus.|Ik woon in een flatgebouw.
school|el colegio|school|l'école|die Schule|de school|364,112|330,148
Voy al colegio a pie.|I walk to school.|Je vais à l'école à pied.|Ich gehe zu Fuß zur Schule.|Ik ga lopend naar school.
bakery|la panadería|bakery|la boulangerie|die Bäckerei|de bakker|482,122|482,146
Compro pan en la panadería.|I buy bread at the bakery.|J'achète du pain à la boulangerie.|Ich kaufe Brot in der Bäckerei.|Ik koop brood bij de bakker.
house|la casa|house|la maison|das Haus|het huis|655,258
La casa tiene la puerta roja.|The house has a red door.|La maison a une porte rouge.|Das Haus hat eine rote Tür.|Het huis heeft een rode deur.
tree|el árbol|tree|l'arbre|der Baum|de boom|762,250
Hay un pájaro en el árbol.|There is a bird in the tree.|Il y a un oiseau dans l'arbre.|Im Baum sitzt ein Vogel.|Er zit een vogel in de boom.
streetlamp|la farola|streetlamp|le lampadaire|die Straßenlaterne|de straatlantaarn|96,214|80,182
La farola se enciende de noche.|The streetlamp comes on at night.|Le lampadaire s'allume la nuit.|Die Straßenlaterne geht nachts an.|De straatlantaarn gaat 's nachts aan.
bus-stop|la parada de autobús|bus stop|l'arrêt de bus|die Bushaltestelle|de bushalte|118,250|118,268
Te espero en la parada de autobús.|I'll wait for you at the bus stop.|Je t'attends à l'arrêt de bus.|Ich warte an der Bushaltestelle auf dich.|Ik wacht op je bij de bushalte.
traffic-light|el semáforo|traffic light|le feu|die Ampel|het stoplicht|384,276|334,290
¡Para! El semáforo está en rojo.|Stop! The traffic light is red.|Stop ! Le feu est rouge.|Halt! Die Ampel ist rot.|Stop! Het stoplicht staat op rood.
bench|el banco|bench|le banc|die Bank|de bank|206,346|215,366
Nos sentamos en el banco.|We sit on the bench.|On s'assoit sur le banc.|Wir setzen uns auf die Bank.|We gaan op de bank zitten.
bin|la papelera|litter bin|la poubelle|der Abfalleimer|de prullenbak|282,398
Usa la papelera.|Use the litter bin.|Utilise la poubelle.|Benutz den Abfalleimer.|Gebruik de prullenbak.
postbox|el buzón|postbox|la boîte aux lettres|der Briefkasten|de brievenbus|584,320|583,348
Echa la carta al buzón.|Put the letter in the postbox.|Mets la lettre dans la boîte aux lettres.|Wirf den Brief in den Briefkasten.|Doe de brief in de brievenbus.
pavement|la acera|pavement|le trottoir|der Gehweg|de stoep|500,414
Camina por la acera.|Walk on the pavement.|Marche sur le trottoir.|Geh auf dem Gehweg.|Loop op de stoep.
car|el coche|car|la voiture|das Auto|de auto|722,422|722,446
El coche es amarillo.|The car is yellow.|La voiture est jaune.|Das Auto ist gelb.|De auto is geel.
pedestrian|la peatona|pedestrian|la piétonne|die Fußgängerin|de voetganger|404,506
La peatona cruza la calle.|The pedestrian crosses the street.|La piétonne traverse la rue.|Die Fußgängerin geht über die Straße.|De voetganger steekt de straat over.
bus|el autobús|bus|le bus|der Bus|de bus|112,502
El autobús llega tarde.|The bus is late.|Le bus est en retard.|Der Bus hat Verspätung.|De bus is te laat.
road|la calzada|road|la chaussée|die Fahrbahn|de rijbaan|516,482
No juegues en la calzada.|Don't play in the road.|Ne joue pas sur la chaussée.|Spiel nicht auf der Fahrbahn.|Speel niet op de rijbaan.
bike|la bici|bike|le vélo|das Fahrrad|de fiets|622,490|604,518
Voy en bici al parque.|I ride my bike to the park.|Je vais au parc à vélo.|Ich fahre mit dem Fahrrad in den Park.|Ik ga met de fiets naar het park.
crossing|el paso de cebra|zebra crossing|le passage piéton|der Zebrastreifen|het zebrapad|404,584
Cruza por el paso de cebra.|Cross at the zebra crossing.|Traverse au passage piéton.|Geh über den Zebrastreifen.|Steek over bij het zebrapad.` }],
}, {
  id: 'coche', group: 'calle', title: 'El coche | The car | La voiture | Das Auto | De auto', thumb: [0, 20, 800, 520],
  drawings: [{ draw: () => R(0, 0, 800, 560, 0, '#f3f8f6') + car(), box: [0, 84, 800, 376], words: `
windscreen|el parabrisas|windscreen|le pare-brise|die Windschutzscheibe|de voorruit|186,124|288,226
El parabrisas está sucio.|The windscreen is dirty.|Le pare-brise est sale.|Die Windschutzscheibe ist schmutzig.|De voorruit is vies.
steering-wheel|el volante|steering wheel|le volant|das Lenkrad|het stuur|346,108|350,216
Pon las dos manos en el volante.|Put both hands on the steering wheel.|Mets les deux mains sur le volant.|Leg beide Hände ans Lenkrad.|Leg beide handen aan het stuur.
roof|el techo|roof|le toit|das Dach|het dak|460,132|460,156
Hay una maleta en el techo.|There is a suitcase on the roof.|Il y a une valise sur le toit.|Auf dem Dach liegt ein Koffer.|Er ligt een koffer op het dak.
aerial|la antena|aerial|l'antenne|die Antenne|de antenne|640,112|574,122
La radio necesita la antena.|The radio needs the aerial.|La radio a besoin de l'antenne.|Das Radio braucht die Antenne.|De radio heeft de antenne nodig.
mirror|el retrovisor|wing mirror|le rétroviseur|der Außenspiegel|de buitenspiegel|124,168|242,238
Mira por el retrovisor.|Look in the wing mirror.|Regarde dans le rétroviseur.|Schau in den Außenspiegel.|Kijk in de buitenspiegel.
bonnet|el capó|bonnet|le capot|die Motorhaube|de motorkap|84,212|160,264
El motor está debajo del capó.|The engine is under the bonnet.|Le moteur est sous le capot.|Der Motor ist unter der Motorhaube.|De motor zit onder de motorkap.
headlight|el faro|headlight|le phare|der Scheinwerfer|de koplamp|70,254|80,292
Enciende los faros: es de noche.|Turn on the headlights: it's dark.|Allume les phares : il fait nuit.|Mach die Scheinwerfer an: Es ist dunkel.|Doe de koplampen aan: het is donker.
window|la ventanilla|window|la vitre|das Fenster|het raampje|440,216
Baja la ventanilla.|Open the window.|Baisse la vitre.|Mach das Fenster runter.|Doe het raampje open.
boot|el maletero|boot|le coffre|der Kofferraum|de kofferbak|708,208|690,262
Las maletas van en el maletero.|The suitcases go in the boot.|Les valises vont dans le coffre.|Die Koffer kommen in den Kofferraum.|De koffers gaan in de kofferbak.
rear-light|la luz trasera|rear light|le feu arrière|das Rücklicht|het achterlicht|742,250|738,294
La luz trasera no funciona.|The rear light doesn't work.|Le feu arrière ne marche pas.|Das Rücklicht geht nicht.|Het achterlicht doet het niet.
door|la puerta|door|la portière|die Tür|het portier|312,338
Cierra bien la puerta.|Close the door properly.|Ferme bien la portière.|Mach die Tür richtig zu.|Doe het portier goed dicht.
handle|la manilla|door handle|la poignée|der Türgriff|de deurkruk|486,316|486,288
Tira de la manilla.|Pull the door handle.|Tire la poignée.|Zieh am Türgriff.|Trek aan de deurkruk.
plate|la matrícula|number plate|la plaque d'immatriculation|das Nummernschild|het kenteken|112,430|68,372
Apunta la matrícula.|Write down the number plate.|Note la plaque d'immatriculation.|Schreib das Nummernschild auf.|Schrijf het kenteken op.
tyre|el neumático|tyre|le pneu|der Reifen|de band|286,430|218,416
El neumático está pinchado.|The tyre is flat.|Le pneu est crevé.|Der Reifen ist platt.|De band is lek.
wheel|la rueda|wheel|la roue|das Rad|het wiel|632,384
El coche tiene cuatro ruedas.|The car has four wheels.|La voiture a quatre roues.|Das Auto hat vier Räder.|De auto heeft vier wielen.
exhaust|el tubo de escape|exhaust|le pot d'échappement|der Auspuff|de uitlaat|710,430|768,390
Sale humo del tubo de escape.|Smoke comes out of the exhaust.|De la fumée sort du pot d'échappement.|Aus dem Auspuff kommt Rauch.|Er komt rook uit de uitlaat.` }],
}];
