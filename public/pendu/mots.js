// Les mots de l'ordinateur et du bouton « Au hasard ». Faciles : rangés par thème, le thème sert d'indice.
const THEMES = {
  Animal: 'chat,chien,lapin,cheval,vache,cochon,mouton,chèvre,poule,canard,souris,éléphant,girafe,lion,tigre,singe,zèbre,panda,renard,loup,écureuil,hérisson,tortue,serpent,grenouille,crocodile,dauphin,baleine,requin,pingouin,papillon,abeille,coccinelle,fourmi,araignée,escargot,hibou,perroquet,kangourou,chameau',
  'Ça se mange': 'pomme,banane,fraise,cerise,orange,citron,raisin,ananas,tomate,carotte,salade,concombre,haricot,champignon,pomme de terre,fromage,beurre,yaourt,jambon,poulet,saucisse,omelette,pain,baguette,croissant,brioche,crêpe,gaufre,gâteau,chocolat,bonbon,biscuit,confiture,miel,riz,pâtes,pizza,soupe,compote,noisette',
  'Dans la maison': 'table,chaise,lit,armoire,canapé,fauteuil,lampe,miroir,tapis,rideau,porte,fenêtre,escalier,cuisine,chambre,salon,douche,baignoire,robinet,savon,serviette,brosse à dents,assiette,fourchette,couteau,cuillère,verre,bouteille,casserole,poêle,frigo,four,balai,aspirateur,oreiller,couverture,réveil,téléphone,télévision,ordinateur,parapluie,clé',
  'Dans la nature': 'arbre,fleur,feuille,forêt,montagne,rivière,lac,mer,plage,sable,rocher,île,soleil,lune,étoile,nuage,pluie,neige,vent,orage,éclair,arc-en-ciel,herbe,rose,tulipe,marguerite,sapin,champ,volcan,désert,cascade,caillou,prairie,tournesol',
  'Ça se porte': 'pantalon,chemise,robe,jupe,pull,manteau,veste,chaussure,chaussette,botte,sandale,chapeau,casquette,bonnet,écharpe,gant,ceinture,pyjama,maillot de bain,lunettes,bague,collier,bracelet,montre,cravate,tablier',
  'Le corps': 'tête,bras,jambe,main,pied,doigt,oreille,bouche,nez,œil,dent,langue,cheveux,ventre,dos,genou,coude,épaule,cou,cœur,menton,front,cheville,pouce',
  'À l’école': 'école,crayon,stylo,gomme,cahier,livre,cartable,trousse,règle,ciseaux,colle,tableau,craie,ardoise,maîtresse,élève,récréation,cantine,lecture,calcul,dictée,peinture,dessin,classe',
  Métier: 'boulanger,pompier,policier,médecin,infirmière,dentiste,vétérinaire,facteur,jardinier,cuisinier,serveur,coiffeur,fermier,pêcheur,pilote,chanteur,danseuse,acteur,peintre,plombier,maçon,astronaute,photographe,magicien',
  'Ça roule, ça vole, ça flotte': 'voiture,vélo,moto,camion,autobus,train,métro,avion,hélicoptère,fusée,bateau,tracteur,trottinette,ambulance,taxi,voilier,scooter,poussette,remorque,barque',
  'Sport, jeu et musique': 'football,tennis,natation,danse,judo,ski,ballon,raquette,course,patinage,basket,rugby,cartes,dés,puzzle,poupée,toupie,cerf-volant,balançoire,toboggan,marelle,cache-cache,guitare,piano,tambour,flûte,violon,trompette,chanson',
  'Un endroit': 'maison,château,ferme,jardin,parc,marché,boulangerie,pharmacie,hôpital,gare,aéroport,cinéma,théâtre,musée,bibliothèque,piscine,stade,restaurant,hôtel,village,ville,pont,phare,zoo,cirque,camping',
  'Fête et histoire': 'anniversaire,cadeau,bougie,sorcière,princesse,chevalier,dragon,fantôme,pirate,trésor,licorne,géant,fée,robot,carnaval,guirlande,père Noël,feu d’artifice,déguisement,masque,couronne,baguette magique,sirène',
};
export const FACILES = Object.entries(THEMES).flatMap(([indice, l]) => l.split(',').map(mot => ({ mot, indice })));
export const DIFFICILES = `abracadabra,accordéoniste,acupuncture,agrafeuse,albatros,alchimiste,algorithme,ambidextre,amphithéâtre,anémone,anticyclone,apiculteur,apothicaire,aquarelle,archéologue,archipel,arithmétique,asphyxie,asymétrie,atmosphère,autochtone,avalanche,axolotl,
baobab,baromètre,basilic,bathyscaphe,bégonia,bibliothécaire,bijoutier,bivouac,borborygme,boussole,brouhaha,bungalow,
cacahuète,cacophonie,calligraphie,caméléon,camouflage,carambolage,cartographe,catacombes,cataclysme,chirurgien,chlorophylle,chorégraphie,chrysalide,chrysanthème,clepsydre,coccyx,colibri,conquistador,coquelicot,cornemuse,cosmonaute,crépuscule,crypte,cyclone,cyprès,
dactylographe,daltonien,diaphragme,dictionnaire,diplodocus,dithyrambe,dromadaire,dynamite,dynastie,
ébéniste,ecchymose,échiquier,éclipse,écosystème,effervescence,électricité,embouteillage,encyclopédie,énigmatique,enjoliveur,épouvantail,équilibriste,équinoxe,escarmouche,espiègle,étymologie,eucalyptus,extravagant,
farfadet,fjord,flibustier,frontispice,funambule,
galaxie,gargouille,gazouillis,girouette,glockenspiel,gondole,gymnastique,gyroscope,
hallebarde,harmonica,hémisphère,hiéroglyphe,hippocampe,hippopotame,horoscope,hurluberlu,hygiène,hypothèse,
iceberg,iguane,imbroglio,incognito,inextricable,interrupteur,invraisemblable,
jacinthe,jonquille,joaillier,jujube,
kaléidoscope,kayak,kimono,kiosque,koala,
labyrinthe,lampadaire,larynx,lynx,luciole,lyrique,
magnétisme,mandoline,maraudeur,marionnette,mappemonde,mausolée,mélancolie,métamorphose,météorite,microscope,mirabelle,mosaïque,moustiquaire,mystérieux,mythologie,
nénuphar,nitroglycérine,nomenclature,nostalgie,numismate,
oasis,obélisque,observatoire,océanographe,onomatopée,orchidée,orfèvre,origami,ornithorynque,orthographe,oxygène,
pachyderme,paléontologue,palindrome,pamplemousse,pantomime,papyrus,parallélépipède,paratonnerre,parchemin,pélican,périscope,perpendiculaire,pharaon,philatéliste,photosynthèse,physionomie,pictogramme,plénipotentiaire,porc-épic,prestidigitateur,psychologue,ptérodactyle,pyramide,
quadrilatère,quadriceps,quincaillerie,quiproquo,
ratatouille,rébus,réglisse,réverbère,rhinocéros,rhododendron,rhubarbe,rocambolesque,rythme,
sarcophage,saxophone,scaphandre,scarabée,scorpion,silhouette,somnambule,sortilège,spéléologue,stalactite,stalagmite,stéthoscope,strapontin,subterfuge,symétrie,symphonie,synonyme,
tarentule,tintamarre,topinambour,trampoline,trapèze,tricératops,troglodyte,tumulte,typhon,
ukulélé,ultraviolet,ubiquité,
ventriloque,vertigineux,vestibule,volubile,voltige,
wagonnet,whist,xylophone,yacht,yeti,zeppelin,zigzag,zodiaque`.split(/,\s*/);
// un mot au hasard, si possible jamais vu récemment (recents : liste de mots)
export function hasard(dur, rnd = Math.random, recents = []) {
  const all = dur ? DIFFICILES.map(mot => ({ mot, indice: '' })) : FACILES, l = all.filter(x => !recents.includes(x.mot)), t = l.length ? l : all;
  return t[Math.floor(rnd() * t.length)];
}
