// Personnages à deviner, par thème. Un nom ne figure que dans un seul thème.
const T = (nom, l) => ({ nom, l: l.trim().split(/\s*[;\n]\s*/) });
export const THEMES = [
T('Histoire', `Napoléon Bonaparte;Jules César;Cléopâtre;Jeanne d'Arc;Louis XIV;Marie-Antoinette;Charlemagne;Vercingétorix;Charles de Gaulle;Adolf Hitler
Joseph Staline;Winston Churchill;Gandhi;Nelson Mandela;Martin Luther King;Che Guevara;Christophe Colomb;Marco Polo;Léonard de Vinci;Albert Einstein
Marie Curie;Louis Pasteur;Isaac Newton;Galilée;Gustave Eiffel;Victor Hugo;Molière;William Shakespeare;Vincent van Gogh;Pablo Picasso
Toutânkhamon;Alexandre le Grand;Attila;Gengis Khan;Robespierre;Abraham Lincoln;George Washington;John F. Kennedy;Barack Obama;Elizabeth II
Lady Diana;Neil Armstrong;Anne Frank;Simone Veil;Rosa Parks;Al Capone;Raspoutine;Sigmund Freud;Karl Marx;Néron;Mozart;Beethoven;Coco Chanel;Frida Kahlo`),
T('Films et séries', `James Bond;Indiana Jones;Dark Vador;Luke Skywalker;Yoda;Harry Potter;Hermione Granger;Voldemort;Gandalf;Frodon
Gollum;Jack Sparrow;Terminator;Rocky Balboa;Rambo;E.T.;King Kong;Godzilla;Le Joker;Batman
Superman;Spider-Man;Iron Man;Hulk;Thor;Wonder Woman;Catwoman;Zorro;Tarzan;Sherlock Holmes
Mary Poppins;Dracula;Frankenstein;Forrest Gump;Jack Dawson;Katniss Everdeen;Neo;Willy Wonka;Charlie Chaplin;Louis de Funès
Marilyn Monroe;Brigitte Bardot;Jean Dujardin;Omar Sy;Leonardo DiCaprio;Will Smith;Tom Cruise;Brad Pitt;Mister Bean;Walter White
Mercredi Addams;Eleven;Daenerys Targaryen;Jon Snow;Docteur House;OSS 117`),
T('Dessins animés et BD', `Mickey;Donald;Dingo;Bugs Bunny;Titi;Tom et Jerry;Scooby-Doo;Homer Simpson;Bart Simpson;Bob l'éponge
Patrick Étoile;Shrek;L'Âne de Shrek;Le Chat potté;Simba;Elsa;Olaf;Vaiana;Aladdin;Le Génie d'Aladdin
Ariel;Mulan;Pocahontas;Dumbo;Bambi;Nemo;Dory;Buzz l'Éclair;Woody;Flash McQueen
Ratatouille;Monsieur Indestructible;Stitch;Un Minion;Astérix;Obélix;Idéfix;Tintin;Capitaine Haddock;Milou
Lucky Luke;Les Dalton;Gaston Lagaffe;Titeuf;Le Schtroumpf farceur;La Schtroumpfette;Gargamel;Snoopy;Garfield;Naruto
Son Goku;Luffy;Sailor Moon;Totoro;Peppa Pig;Babar;Oui-Oui;Dora l'exploratrice`),
T('Jeux vidéo et jouets', `Mario;Luigi;Princesse Peach;Bowser;Yoshi;Sonic;Pac-Man;Pikachu;Dracaufeu;Zelda
Link;Lara Croft;Donkey Kong;Kirby;Steve de Minecraft;Un Creeper;Rayman;Un Lapin crétin;Crash Bandicoot;Ezio Auditore
Kratos;Ken de Street Fighter;Wario;Toad;Tails;Barbie;Ken;Un Playmobil;Un Lego;Monsieur Patate
Un Pokémon;Un Furby;Un Bisounours;Action Man;Tetris;Un Sims;Mega Man;Master Chief;Geralt de Riv;Ellie de The Last of Us`),
T('Musique', `Michael Jackson;Elvis Presley;Freddie Mercury;Madonna;Beyoncé;Rihanna;Lady Gaga;Taylor Swift;Billie Eilish;Eminem
Bob Marley;John Lennon;David Bowie;Mick Jagger;Kurt Cobain;Jimi Hendrix;Elton John;Céline Dion;Johnny Hallyday;Édith Piaf
Claude François;Serge Gainsbourg;Charles Aznavour;Jacques Brel;Jean-Jacques Goldman;Mylène Farmer;Stromae;Angèle;Aya Nakamura;Jul
Soprano;Gims;Orelsan;Booba;Nekfeu;Daft Punk;David Guetta;Patrick Bruel;Renaud;Florent Pagny
Shakira;Adele;Ed Sheeran;Bruno Mars;Justin Bieber;Ariana Grande;Snoop Dogg;Drake;Dalida;Joe Dassin;Sheila;Amy Winehouse`),
T('Sport', `Zinédine Zidane;Kylian Mbappé;Lionel Messi;Cristiano Ronaldo;Neymar;Pelé;Diego Maradona;David Beckham;Antoine Griezmann;Thierry Henry
Olivier Giroud;Didier Deschamps;Éric Cantona;Franck Ribéry;Karim Benzema;Michel Platini;Antoine Dupont;Sébastien Chabal;Jonah Lomu;Teddy Riner
Tony Parker;Michael Jordan;LeBron James;Kobe Bryant;Shaquille O'Neal;Victor Wembanyama;Rafael Nadal;Roger Federer;Novak Djokovic;Serena Williams
Yannick Noah;Usain Bolt;Marie-José Pérec;Mohamed Ali;Mike Tyson;Michael Phelps;Laure Manaudou;Léon Marchand;Florent Manaudou;Tony Estanguet
Lewis Hamilton;Michael Schumacher;Ayrton Senna;Sébastien Loeb;Bernard Hinault;Lance Armstrong;Martin Fourcade;Tony Hawk;Tiger Woods;Simone Biles`),
T('Contes et légendes', `Le Petit Chaperon rouge;Le Grand Méchant Loup;Blanche-Neige;Cendrillon;La Belle au bois dormant;Raiponce;Le Petit Poucet;Le Chat botté;Pinocchio;Peter Pan
Le Capitaine Crochet;La Fée Clochette;Alice au pays des merveilles;Le Chapelier fou;La Reine de cœur;Robin des Bois;Le Roi Arthur;Merlin;Lancelot;Sinbad le marin
Ali Baba;Shéhérazade;Le Père Noël;La Petite Souris;Le Lapin de Pâques;Saint Nicolas;Le Père Fouettard;Zeus;Poséidon;Hercule
Achille;Ulysse;Méduse;Le Minotaure;Icare;Cupidon;Aphrodite;Le Cheval de Troie;Le Petit Prince;Quasimodo
Le Yéti;Le Monstre du Loch Ness;Une Sirène;Un Vampire;Un Loup-garou;Une Licorne;Un Dragon;Casper le fantôme;Barbe bleue;Adam et Ève
Noé;Moïse;D'Artagnan;Don Quichotte;Gavroche;Boucle d'or`),
];
