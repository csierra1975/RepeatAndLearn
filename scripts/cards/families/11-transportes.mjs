import { at, grid } from '../draw.mjs';
import { ambulance, bike, bus, car, fireengine, helicopter, lorry, motorbike, plane, policecar, sailing, ship, taxi, train, tram, underground, van, waves } from '../vehicles.mjs';

const v = (d, k = 1, y = 38) => at(0, y, d, k);
const transport = grid([
  ['car', v(car(), 1.1)], ['bus', v(bus(), 1.05)], ['lorry', v(lorry(), 1.05)], ['van', v(van(), 1.1)],
  ['bike', v(bike(), 1.1)], ['motorbike', v(motorbike(), 1.15)], ['train', v(train())], ['underground', v(underground())],
  ['tram', v(tram(), 0.95, 42)], ['taxi', v(taxi(), 1.1)], ['plane', v(plane(), 1.02, 42)], ['helicopter', v(helicopter(), 1.05, 44)],
  ['sailing', v(sailing() + waves(), 0.95, 42)], ['ship', v(ship() + waves(), 1, 38)], ['ambulance', v(ambulance(), 1.05)], ['fireengine', v(fireengine(), 1.05)],
], { cols: 4 });

export default [{
  id: 'transportes', group: 'calle', title: 'Los transportes | Transport | Les transports | Verkehrsmittel | Vervoer', thumb: [0, 0, 400, 260],
  drawings: [{ ...transport, words: `
car|el coche|car|la voiture|das Auto|de auto
Vamos al pueblo en coche.|We go to the village by car.|On va au village en voiture.|Wir fahren mit dem Auto ins Dorf.|We gaan met de auto naar het dorp.
bus|el autobús|bus|le bus|der Bus|de bus
El autobús llega tarde.|The bus is late.|Le bus est en retard.|Der Bus kommt zu spät.|De bus komt te laat.
lorry|el camión|lorry|le camion|der Lkw|de vrachtwagen
El camión lleva fruta.|The lorry carries fruit.|Le camion transporte des fruits.|Der Lkw transportiert Obst.|De vrachtwagen vervoert fruit.
van|la furgoneta|van|la camionnette|der Lieferwagen|het busje
La furgoneta reparte paquetes.|The van delivers parcels.|La camionnette livre des colis.|Der Lieferwagen bringt Pakete.|Het busje bezorgt pakjes.
bike|la bicicleta|bicycle|le vélo|das Fahrrad|de fiets
Voy al cole en bicicleta.|I go to school by bicycle.|Je vais à l'école à vélo.|Ich fahre mit dem Fahrrad zur Schule.|Ik ga met de fiets naar school.
motorbike|la moto|motorbike|la moto|das Motorrad|de motor
La moto hace mucho ruido.|The motorbike makes a lot of noise.|La moto fait beaucoup de bruit.|Das Motorrad macht viel Lärm.|De motor maakt veel lawaai.
train|el tren|train|le train|der Zug|de trein
El tren sale a las nueve.|The train leaves at nine.|Le train part à neuf heures.|Der Zug fährt um neun ab.|De trein vertrekt om negen uur.
underground|el metro|underground|le métro|die U-Bahn|de metro
El metro va lleno.|The underground is crowded.|Le métro est plein.|Die U-Bahn ist voll.|De metro zit vol.
tram|el tranvía|tram|le tramway|die Straßenbahn|de tram
El tranvía cruza la ciudad.|The tram crosses the city.|Le tramway traverse la ville.|Die Straßenbahn fährt durch die Stadt.|De tram rijdt door de stad.
taxi|el taxi|taxi|le taxi|das Taxi|de taxi
Pedimos un taxi.|We called a taxi.|On a appelé un taxi.|Wir haben ein Taxi gerufen.|We hebben een taxi gebeld.
plane|el avión|plane|l'avion|das Flugzeug|het vliegtuig
El avión vuela muy alto.|The plane flies very high.|L'avion vole très haut.|Das Flugzeug fliegt sehr hoch.|Het vliegtuig vliegt heel hoog.
helicopter|el helicóptero|helicopter|l'hélicoptère|der Hubschrauber|de helikopter
El helicóptero aterriza en el tejado.|The helicopter lands on the roof.|L'hélicoptère atterrit sur le toit.|Der Hubschrauber landet auf dem Dach.|De helikopter landt op het dak.
sailing|el velero|sailing boat|le voilier|das Segelboot|de zeilboot
El velero necesita viento.|The sailing boat needs wind.|Le voilier a besoin de vent.|Das Segelboot braucht Wind.|De zeilboot heeft wind nodig.
ship|el barco|ship|le bateau|das Schiff|het schip
El barco cruza el mar.|The ship crosses the sea.|Le bateau traverse la mer.|Das Schiff fährt über das Meer.|Het schip vaart over de zee.
ambulance|la ambulancia|ambulance|l'ambulance|der Krankenwagen|de ambulance
Llama a una ambulancia.|Call an ambulance.|Appelle une ambulance.|Ruf einen Krankenwagen.|Bel een ambulance.
fireengine|el camión de bomberos|fire engine|le camion de pompiers|das Feuerwehrauto|de brandweerwagen
El camión de bomberos es rojo.|The fire engine is red.|Le camion de pompiers est rouge.|Das Feuerwehrauto ist rot.|De brandweerwagen is rood.` }],
}];
