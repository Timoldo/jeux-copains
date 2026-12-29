// Amorces de défauts, à lire après « C'est un 10 mais il… » ou « C'est une 10 mais elle… » :
// chaque idée commence donc par un verbe et marche au masculin comme au féminin.
// Trois paniers : petites manies (bonnes notes), agaçant (notes moyennes), rédhibitoire (mauvaises notes).
export const IDEES = [`
applaudit quand l’avion atterrit
met du ketchup sur les pâtes
parle à ses plantes tous les matins
chante faux sous la douche
pleure devant les publicités
met un pull même en plein été
garde tous ses tickets de cinéma
donne un prénom à sa voiture
dort avec des chaussettes
mange la pizza avec un couteau et une fourchette
relit la fin du livre avant de le commencer
fait des listes de ses listes
dit bonjour aux chats dans la rue
connaît toutes les chansons des dessins animés
range ses livres par couleur
met trois réveils pour se lever
trempe ses tartines salées dans le chocolat chaud
garde les jolis sacs en papier au cas où
rit à ses propres blagues avant la fin
prend toujours le même plat au restaurant
danse dans les rayons du supermarché
commence Noël au mois d’octobre
collectionne les aimants de frigo
prend son petit déjeuner à midi
fait des bruits de moteur en courant
boit son café froid
raconte ses rêves pendant tout le petit déjeuner
porte des chaussettes dépareillées
prend en photo chaque coucher de soleil
met des glaçons dans son lait
a peur des pigeons
salue les gens qui ne l’ont pas vu
mange les frites une par une
connaît par cœur les horaires du bus
fait des pique-niques dans son salon
garde la dernière bouchée pendant dix minutes
met de la musique de Noël pour faire le ménage
fait semblant de connaître tous les vins
lit les modes d’emploi en entier
s’endort toujours avant la fin du film
met du fromage sur tout
fait un vœu à chaque passage sous un pont
compte les marches des escaliers
n’aime pas le chocolat
porte des lunettes de soleil quand il pleut
apprend un nouveau tour de magie par semaine
parle à la télévision pendant les matchs
découpe ses crêpes en carrés parfaits
fait la révérence pour dire merci
garde un bonbon dans chaque poche`, `
répond « ok » à tous tes longs messages
arrive avec une heure de retard à chaque fois
envoie des messages vocaux de huit minutes
raconte la fin des films
met de l’ananas et des anchois sur la pizza
parle de ses vacances à chaque repas
pique tes frites après avoir dit « je n’ai pas faim »
mâche la bouche ouverte
regarde son téléphone pendant tout le dîner
ne remplace jamais le rouleau de papier toilette
met de la musique à fond à sept heures du matin
corrige chaque faute que tu fais
ronfle comme un tracteur
n’a jamais de batterie sur son téléphone
met dix alarmes et n’en entend aucune
laisse la vaisselle dans l’évier « pour la laisser tremper »
parle à la troisième personne
pose les pieds sur la table basse des autres
dit « du coup » trois fois par phrase
fait craquer ses doigts en réunion
prend la moitié de la couette puis l’autre moitié
commente tous les films du début à la fin
oublie ton anniversaire une fois sur deux
essaie de te vendre des bougies
demande un selfie toutes les cinq minutes
remet le lait au frigo quand la bouteille est vide
répond « et alors ? » à toutes tes histoires
klaxonne dès que le feu passe au vert
triche au Monopoly
boude quand la partie de cartes est perdue
met son téléphone sur haut-parleur dans le train
annule toujours au dernier moment
ne sait pas dire où sont passées tes affaires
claque les portes sans le faire exprès
applique du parfum jusqu’à faire tousser tout le monde
dit que tout était mieux avant
imite la mouette à table, très mal et très souvent
t’appelle au lieu d’écrire, et toujours à minuit
partage l’addition au centime près
met du sable partout en rentrant de la plage
ne range jamais ses chaussures dans l’entrée
veut toujours choisir le film et s’endort devant
explique les blagues après les avoir racontées
garde ses vieux yaourts jusqu’à ce qu’ils bougent
lit tes messages par-dessus ton épaule
parle de son ex à chaque rendez-vous
regarde l’épisode suivant sans toi
coupe la parole pour finir tes phrases, mal
a déjà un avis sur tout, même sur ta moquette
fait la course avec les gens dans les escalators`, `
ne se lave les dents que le dimanche
se coupe les ongles à table
met des chaussettes mouillées exprès
lit ton journal intime à voix haute
jette ses déchets par la fenêtre de la voiture
ment sur absolument tout, même sur l’heure
parle encore à son ex tous les jours
crie sur les serveurs
double tout le monde dans les files d’attente
se mouche dans la nappe
invite sa mère à tous vos rendez-vous
garde ses rognures d’ongles dans un bocal
ne dit jamais ni bonjour ni merci
veut que tu lui demandes la permission de sortir
raconte tous tes secrets au voisin
lave ses chaussettes avec la vaisselle
fait semblant de ne pas te connaître en public
remet son chewing-gum mâché dans le paquet
envoie quarante messages si tu ne réponds pas en une minute
fait payer ses amis pour un verre d’eau
part toujours aux toilettes quand l’addition arrive
utilise ta brosse à dents
crache ses noyaux d’olives par terre chez les autres
a vendu ton vélo sans te le dire
prend le dernier morceau, puis te dit qu’il en restait un
klaxonne les personnes âgées qui traversent
essuie ses mains sur ton pull
regarde dans ton téléphone dès que tu tournes le dos
met du jus de poisson dans son parfum
n’a pas changé ses draps depuis deux ans
sifflote le même air jour et nuit
a oublié ton prénom après trois ans
mange la nourriture du chat en cachette
dit du mal de tous ses amis dès qu’ils sortent
garde une araignée géante dans son lit
refuse de rire et te demande d’arrêter
note tes défauts dans un tableau et l’envoie à ta famille
rend toujours les choses cassées sans rien dire
fait des blagues pendant les enterrements
t’oblige à regarder ses dix heures de vidéos de vacances
n’éteint jamais son réveil, même en vacances chez toi
a mangé ton gâteau d’anniversaire avant la fête
met des pièges à souris dans le placard à biscuits
prend des douches une fois par mois
éternue toujours sans mettre la main
se gare toujours sur deux places
vole les pourboires sur les tables
abandonne ses amis dès que la pluie tombe
pose des questions pièges puis boude trois jours
promet tout et ne fait jamais rien`].map(t => t.trim().split('\n'));
export const panier = note => note >= 7 ? 0 : note >= 4 ? 1 : 2;
