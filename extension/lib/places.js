// Portugal by district and municipality, with the parishes of each one: some
// sites only say the parish. A name whose address is not just the name in small
// letters is written "address=name".
export const PORTUGAL = `
Açores
  Angra do Heroísmo|altares angra cinco-ribeiras doze-ribeiras feteira nossa-senhora-da-conceicao porto-judeu posto-santo raminho ribeirinha santa-barbara santa-luzia sao-bartolomeu-de-regatos sao-bento sao-mateus-da-calheta sao-pedro se serreta terra-cha vila-de-sao-sebastiao
  Calheta (Açores)|calheta norte-pequeno nossa-senhora-do-rosario ribeira-seca santo-antao topo
  Corvo|corvo
  Horta|angustias capelo castelo-branco cedros conceicao feteira flamengos horta matriz pedro-miguel praia-do-almoxarife praia-do-norte ribeirinha salao
  Lagoa (Açores)|agua-de-pau cabouco lagoa nossa-senhora-do-rosario ribeira-cha santa-cruz
  Lajes das Flores|faja-grande fajazinha fazenda lajedo lajes-das-flores lomba mosteiro
  Lajes do Pico|calheta-de-nesquim lajes-do-pico piedade ribeiras ribeirinha sao-joao
  Madalena|bandeiras candelaria criacao-velha madalena sao-caetano sao-mateus
  Nordeste|achada achadinha algarvia lomba-da-fazenda nordeste salga santana santo-antonio-de-nordestinho sao-pedro-de-nordestinho
  Ponta Delgada|ajuda-da-bretanha arrifes candelaria capelas covoada faja-de-baixo faja-de-cima fenais-da-luz feteiras ginetes livramento mosteiros pilar-da-bretanha ponta-delgada relva remedios rosto-do-cao santa-barbara santa-clara santo-antonio sao-jose sao-pedro sao-roque sao-sebastiao sao-vicente-ferreira sete-cidades
  Povoação|agua-retorta faial-da-terra furnas nossa-senhora-dos-remedios povoacao ribeira-quente
  Praia da Vitória|agualva biscoitos cabo-da-praia fonte-do-bastardo fontinhas lajes porto-martins praia-da-vitoria quatro-ribeiras santa-cruz sao-bras vila-nova
  Ribeira Grande|calhetas conceicao fenais-da-ajuda lomba-da-maia lomba-de-sao-pedro maia matriz pico-da-pedra porto-formoso rabo-de-peixe ribeira-grande ribeira-seca ribeirinha santa-barbara sao-bras
  Santa Cruz da Graciosa|guadalupe luz santa-cruz-da-graciosa sao-mateus
  Santa Cruz das Flores|caveira cedros ponta-delgada santa-cruz-das-flores
  São Roque do Pico|prainha santa-luzia santo-amaro santo-antonio sao-roque-do-pico
  Velas|manadas neves norte-grande rosais santa-barbara santo-amaro sao-jorge sao-mateus urzelina velas
  Vila do Porto|almagreira santa-barbara santo-espirito sao-pedro vila-do-porto
  Vila Franca do Campo|agua-de-alto ponta-garca ribeira-das-tainhas ribeira-seca sao-miguel sao-pedro vila-franca-do-campo
Aveiro
  Águeda|agadao aguada-de-baixo aguada-de-cima agueda barro belazaima-do-chao borralha castanheira-do-vouga espinhel fermentelos lamas-do-vouga macieira-de-alcoba macinhata-do-vouga ois-da-ribeira prestimo recardaes segadaes travasso trofa valongo-do-vouga
  Albergaria-a-Velha|albergaria-a-velha alquerubim angeja branca frossos ribeira-de-fraguas sao-joao-de-loure valmaior
  Anadia|aguim amoreira-da-gandara ancas arcos avelas-de-caminho avelas-de-cima mogofores moita ois-do-bairro paredes-do-bairro sangalhos sao-lourenco-do-bairro tamengos vila-nova-de-monsarros vilarinho-do-bairro
  Arouca|albergaria-da-serra alvarenga arouca burgo cabreiros canelas chave covelo-de-paivo escariz espiunca fermedo janarde mansores moldes rossas santa-eulalia sao-miguel-do-mato tropeco urro varzea
  Aveiro|aradas cacia eirol eixo esgueira gloria nariz nossa-senhora-de-fatima oliveirinha requeixo santa-joana sao-bernardo sao-jacinto vera-cruz
  Castelo de Paiva|bairros fornos paraiso pedorido raiva real santa-maria-de-sardoura sao-martinho-de-sardoura sobrado
  Espinho|anta espinho guetim paramos silvalde
  Estarreja|avanca beduido canelas fermela pardilho salreu veiros
  Ílhavo|gafanha-da-encarnacao gafanha-da-nazare gafanha-do-carmo ilhavo sao-salvador
  Mealhada|antes barcouco casal-comba luso mealhada pampilhosa vacarica ventosa-do-bairro
  Murtosa|bunheiro monte murtosa torreira
  Oliveira de Azeméis|carregosa cesar fajoes loureiro macieira-de-sarnes macinhata-da-seixa madail nogueira-do-cravo oliveira-de-azemeis ossela palmaz pindelo pinheiro-da-bemposta santiago-de-riba-ul sao-martinho-da-gandara sao-roque travanca ul vila-de-cucujaes
  Oliveira do Bairro|bustos mamarrosa oia oliveira-do-bairro palhaca troviscal
  Ovar|arada cortegaca esmoriz maceda ovar sao-joao sao-vicente-de-pereira-jusa valega
  Santa Maria da Feira|argoncilhe arrifana caldas-de-sao-jorge canedo escapaes espargo fiaes fornos giao guisande lobao louredo lourosa milheiros-de-poiares mosteiro mozelos nogueira-da-regedoura pacos-de-brandao pigeiros rio-meao romariz sanfins sanguedo santa-maria-da-feira santa-maria-de-lamas sao-joao-de-ver sao-miguel-de-souto sao-paio-de-oleiros travanca vale vila-maior
  São João da Madeira|sao-joao-da-madeira
  Sever do Vouga|cedrim couto-de-esteves dornelas paradela pessegueiro-do-vouga rocas-do-vouga sever-do-vouga silva-escura talhadas
  Vagos|calvao covao-do-lobo fonte-de-angeao gafanha-da-boa-hora ouca ponte-de-vagos santa-catarina santo-andre-de-vagos santo-antonio sosa vagos
  Vale de Cambra|aroes cepelos codal junqueira macieira-de-cambra roge sao-pedro-de-casteloes vila-cha vila-cova-de-perrinho
Beja
  Aljustrel|aljustrel ervidel messejana rio-de-moinhos sao-joao-de-negrilhos
  Almodôvar|aldeia-dos-fernandes almodovar gomes-aires rosario santa-clara-a-nova santa-cruz sao-barnabe senhora-da-graca-dos-padroes
  Alvito|alvito vila-nova-da-baronia
  Barrancos|barrancos
  Beja|albernoa baleizao beja beringel cabeca-gorda mombeja nossa-senhora-das-neves quintos salvada salvador santa-clara-de-louredo santa-maria-da-feira santa-vitoria santiago-maior sao-brissos sao-joao-baptista sao-matias trigaches trindade
  Castro Verde|casevel castro-verde entradas santa-barbara-de-padroes sao-marcos-da-ataboeira
  Cuba|cuba faro-do-alentejo vila-alva vila-ruiva
  Ferreira do Alentejo|alfundao canhestros ferreira-do-alentejo figueira-dos-cavaleiros odivelas peroguarda
  Mértola|alcaria-ruiva corte-do-pinto espirito-santo mertola santana-de-cambas sao-joao-dos-caldeireiros sao-miguel-do-pinheiro sao-pedro-de-solis sao-sebastiao-dos-carros
  Moura|amareleja moura povoa-de-sao-miguel safara santo-agostinho santo-aleixo-da-restauracao santo-amador sao-joao-baptista sobral-da-adica
  Odemira|bicos boavista-dos-pinheiros colos longueira-almograve luzianes-gare reliquias saboia santa-clara-a-velha santa-maria sao-luis sao-martinho-das-amoreiras sao-salvador sao-teotonio vale-de-santiago vila-nova-de-milfontes
  Ourique|conceicao garvao ourique panoias santa-luzia santana-da-serra
  Serpa|brinches pias salvador santa-maria serpa vale-de-vargo vila-nova-de-sao-bento vila-verde-de-ficalho
  Vidigueira|pedrogao selmes vidigueira vila-de-frades
Braga
  Amares|amares barreiros besteiros bico bouro caires caldelas carrazedo dornelas ferreiros figueiredo fiscal goaes lago paranhos paredes-secas portela prozelo rendufe santa-maria santa-marta sequeiros seramil torre vilela
  Barcelos|abade-de-neiva aborim adaes aguiar airo aldreu alheira alvelos alvito arcozelo areias areias-de-vilar balugaes barcelinhos barcelos barqueiros bastuco cambeses campo carapecos carreira carvalhal carvalhas chavao chorente cossourado courel couto creixomil cristelo durraes encourados faria feitos fonte-coberta fornelos fragoso galegos gamil gilmonde goios grimancelos gueral igreja-nova lama lijo macieira-de-rates manhente mariz martim midoes milhazes minhotaes monte-de-fralaes moure negreiros oliveira palme panque paradela pedra-furada pereira perelhal pousa quintiaes remelhe rio-covo roriz santa-eugenia santa-eulalia santa-leocadia santa-maria santo-estevao sao-joao sao-martinho sao-pedro sao-pedro-fins sao-verissimo sequeade silva silveiros tamel tregosa ucha varzea viatodos vila-boa vila-cova vila-frescainha vila-seca vilar-de-figos vilar-do-monte
  Braga|adaufe arcos arentim aveleda braga cabreiros celeiros cividade crespos cunha dume escudeiros espinho esporoes este ferreiros figueiredo fradelos fraiao frossos gondizalves gualtar guisande lamacaes lamas lomar maximinos merelim mire-de-tibaes morreira navarra nogueira nogueiro oliveira padim-da-graca palmeira panoias parada-de-tibaes passos pedralva penso pousada priscos real ruilhe santa-lucrecia-de-algeriz santo-estevao sao-joao-do-souto sao-jose-de-sao-lazaro sao-juliao sao-mamede sao-paio sao-pedro sao-vicente sao-vitor se semelhe sequeira sobreposta tadim tebosa tenoes trandeiras vilaca vimieiro
  Cabeceiras de Basto|abadim alvite arco-de-baulhe basto bucos cabeceiras-de-basto cavez faia gondiaes outeiro painzela passos pedraca refojos-de-basto rio-douro vila-nune vilar-de-cunhas
  Celorico de Basto|agilde arnoia basto borba-de-montanha britelo cacarilhe canedo-de-basto carvalho codecoso corgo fervenca gagos gemeos infesta molares moreira-do-castelo ourilhe rego ribas santa-tecla sao-clemente vale-de-bouro veade
  Esposende|antas apulia belinho curvos esposende fao fonte-boa forjaes gandra gemeses mar marinhas palmeira-de-faro rio-tinto vila-cha
  Fafe|aboim agrela antime ardegao armil arnozela aroes cepaes estoraos fafe fareja felgueiras fornelos freitas golaes gontim medelo monte moreira-do-rei pacos pedraido queimadela quinchaes regadas revelhe ribeiros santa-cristina sao-clemente sao-gens sao-martinho sao-romao seidoes serafao silvares travassos varzea-cova vila-cova vinhos
  Guimarães|abacao airao airao-sao-joao aldao arosa ataes azurem balazar barco briteiros-santa-leocadia briteiros-santo-estevao briteiros-sao-salvador brito caldelas calvos candoso candoso-sao-tiago casteloes conde corvite costa creixomil donim fermentoes figueiredo gandarela gemeos gominhaes gonca gondar gondomar guardizela infantas leitoes longos lordelo mascotelos mesao-frio moreira-de-conegos nespereira oleiros oliveira pencelo pinheiro polvoreira ponte prazins prazins-santo-tirso rendufe ronfe sande sande-sao-lourenco santa-eufemia santa-maria sao-clemente sao-cristovao sao-faustino sao-jorge sao-martinho sao-paio sao-sebastiao sao-torcato selho selho-sao-lourenco serzedelo serzedo silvares souto-santa-maria souto-sao-salvador tabuadelo urgezes vermil vila-nova
  Póvoa de Lanhoso|aguas-santas ajude brunhais calvos campos covelas esperanca ferreiros fonte-arcada frades friande galegos garfe geraz-do-minho lanhoso louredo monsul moure nossa-senhora-do-amparo oliveira povoa-de-lanhoso rendufinho santo-emiliao sao-joao-de-rei serzedelo sobradelo-da-goma taide travassos verim vilela
  Terras de Bouro|balanca brufe campo-do-geres carvalheira chamoim chorense ciboes covide gondoriz moimenta monte ribeira rio-caldo souto valdosende vilar vilar-da-veiga
  Vieira do Minho|anisso anjos campos canicada cantelaes cova eira-vedra guilhofrei louredo mosteiro parada-de-bouro pinheiro rossas ruivaes salamonde soengas soutelo tabuacas ventosa vieira-do-minho vilar-do-chao
  Vila Nova de Famalicão|abade-de-vermoim antas arnoso avidos bairro bente brufe cabecudos calendario carreira casteloes cavaloes cruz delaes esmeriz fradelos gaviao gondifelos jesufrei joane lagoa landim lemenhe louro lousado mogege mouquim nine novais oliveira outiz pedome portela pousada-de-saramagos requiao riba-de-ave ribeirao ruivaes santa-eulalia santa-maria sao-cosme sao-martinho sao-mateus seide sezures telhado vale vermoim vila-nova-de-famalicao vilarinho-das-cambas
  Vila Verde|aboim-da-nobrega arcozelo atiaes barbudo barros cabanelas carreiras cervaes coucieiro dossaos escariz esqueiros freiriz geme gomide gondiaes gondomar lage lanhas loureira marrancos mos moure nevogilde oleiros oriz parada-de-gatim passo pico pico-de-regalados ponte prado ribeira-do-neiva sabariz sande santa-marinha santiago sao-mamede sao-martinho sao-miguel sao-pedro soutelo travassos turiz vade valbom valdreu vila-de-prado vila-verde vilarinho
  Vizela|caldas-de-vizela infias santa-eulalia santo-adriao sao-joao sao-miguel sao-paio tagilde vizela
Bragança
  Alfândega da Fé|agrobom alfandega-da-fe cerejais eucisia ferradosa gebelim gouveia parada pombal saldonha sambade sendim-da-ribeira sendim-da-serra soeima vale-pereiro vales valverde vilar-chao vilarelhos vilares-de-vilarica
  Bragança|alfaiao aveleda babe bacal calvelhe carragosa carrazedo castrelos castro-de-avelas coelhoso deilao donai espinhosela failde franca gimonde gondesende gostei grijo-de-parada izeda macedo-do-mato meixedo milhao mos nogueira outeiro parada paradinha-nova paramio pinela pombares quintanilha quintela-de-lampacas rabal rebordainhos rebordaos rio-de-onor rio-frio salsas samil santa-comba-de-rossas santa-maria sao-juliao-de-palacios sao-pedro-de-sarracenos se sendas serapicos sortes zoio
  Carrazeda de Ansiães|amedo beira-grande belver carrazeda-de-ansiaes castanheiro-do-norte fonte-longa lavandeira linhares marzagao mogo-de-malta parambos pereiros pinhal-do-norte pombal ribalonga seixo-de-ansiaes selores vilarinho-da-castanheira zedes
  Freixo de Espada à Cinta|fornos freixo-de-espada-a-cinta lagoaca ligares mazouco poiares
  Macedo de Cavaleiros|ala amendoeira arcas bagueixe bornes burga carrapatas castelaos chacim corticos corujas edroso espadanedo ferreira grijo lagoa lamalonga lamas lombo macedo-de-cavaleiros morais murcos olmos peredo podence salselas santa-combinha sezulfe soutelo-mourisco talhas talhinhas vale-benfeito vale-da-porca vale-de-prados vilar-do-monte vilarinho-de-agrochao vilarinho-do-monte vinhas
  Miranda do Douro|aguas-vivas atenor cicouro constantim duas-igrejas genisio ifanes malhadas miranda-do-douro palacoulo paradela picote povoa sao-martinho-de-angueira sendim silva vila-cha-de-braciosa
  Mirandela|abambres abreiro aguieiras alvites avantos avidagos barcel bouca cabanelas caravelas carvalhais cedaes cobro fradizela franco frechas freixeda lamas-de-orelhao marmelos mascarenhas mirandela murias navalho passos pereira romeu sao-pedro-velho sao-salvador sucaes torre-de-dona-chama vale-de-asnes vale-de-gouvinhas vale-de-salgueiro vale-de-telhas valverde-da-gestosa vila-boa vila-verde
  Mogadouro|azinhoso bemposta bruco brunhoso brunhozinho castanheira castelo-branco castro-vicente meirinhos mogadouro paradela penas-roias peredo-da-bemposta remondes saldanha sanhoane sao-martinho-do-peso soutelo to travanca urros vale-da-madre vale-de-porco valverde ventozelo vila-de-ala vilar-de-rei vilarinho-dos-galegos
  Torre de Moncorvo|acoreira adeganha cabeca-boa cardanha carvicais castedo felgar felgueiras horta-da-vilarica larinho lousa macores mos peredo-dos-castelhanos souto-da-velha torre-de-moncorvo urros
  Vila Flor|assares benlhevai candoso carvalho-de-egas freixiel lodoes mourao nabo roios samoes sampaio santa-comba-de-vilarica seixo-de-manhoses trindade vale-frechoso valtorno vila-flor vilarinho-das-azenhas vilas-boas
  Vimioso|algoso angueira argozelo avelanoso cacarelhos campo-de-viboras carcao matela pinelo santulhao uva vale-de-frades vilar-seco vimioso
  Vinhais|agrochao alvaredos candedo celas curopos edral edrosa ervedosa fresulfe mofreita moimenta montouto nunes ousilhao paco penhas-juntas pinheiro-novo quiras rebordelo santa-cruz santalha sao-jomil sobreiro-de-baixo soeira travanca tuizelo vale-das-fontes vale-de-janeiro vila-boa-de-ousilhao vila-verde vilar-de-lomba vilar-de-ossos vilar-de-peregrinos vilar-seco-de-lomba vinhais
Castelo Branco
  Belmonte|belmonte caria colmeal-da-torre inguias macainhas
  Castelo Branco|alcains almaceda benquerencas cafede castelo-branco cebolais-de-cima escalos-de-baixo escalos-de-cima freixial juncal-do-campo lardosa lourical-do-campo lousa malpica-do-tejo mata monforte-da-beira ninho-do-acor povoa-de-rio-de-moinhos retaxo salgueiro-do-campo santo-andre-das-tojeiras sao-vicente-da-beira sarzedas sobral-do-campo tinalhas
  Covilhã|aldeia-de-sao-francisco-de-assis aldeia-do-souto barco boidobra canhoso cantar-galo casegas cortes-do-meio coutada covilha dominguizo erada ferro orjais ourondo paul peraboa peso sao-jorge-da-beira sarzedo sobral-de-sao-miguel teixoso tortosendo unhais-da-serra vale-formoso vales-do-rio verdelhos vila-do-carvalho
  Fundão|alcaide alcaria alcongosta aldeia-de-joanes aldeia-nova-do-cabo alpedrinha atalaia-do-campo barroca bogas-de-baixo bogas-de-cima capinha castelejo castelo-novo donas enxames fatela fundao janeiro-de-cima lavacolhos mata-da-rainha orca pero-viseu povoa-de-atalaia silvares soalheira souto-da-casa telhado tres-povos vale-de-prazeres valverde
  Idanha-a-Nova|alcafozes aldeia-de-santa-margarida idanha-a-nova idanha-a-velha ladoeiro medelim monfortinho monsanto oledo penha-garcia proenca-a-velha rosmaninhal salvaterra-do-extremo sao-miguel-de-acha segura touloes zebreira
  Oleiros|alvaro cambas estreito-vilar-barroco isna madeira mosteiro oleiros-amieira orvalho sarnadas-de-sao-simao sobral
  Penamacor|aguas aldeia-de-joao-pires aldeia-do-bispo aranhas bemposta benquerenca meimao meimoa pedrogao-de-sao-pedro penamacor salvador vale-da-senhora-da-povoa
  Proença-a-Nova|alvito-da-beira montes-da-senhora peral proenca-a-nova sao-pedro-do-esteval sobreira-formosa
  Sertã|cabecudo carvalhal castelo cernache-do-bonjardim cumeada ermida figueiredo marmeleiro nesperal palhais pedrogao-pequeno serta troviscal varzea-dos-cavaleiros
  Vila de Rei|fundada sao-joao-do-peso vila-de-rei
  Vila Velha de Ródão|fratel perais sarnadas-de-rodao vila-velha-de-rodao
Coimbra
  Arganil|anseriz arganil barril-de-alva benfeita celavisa cepos cerdeira coja folques moura-da-serra piodao pomares pombeiro-da-beira sao-martinho-da-cortica sarzedo secarias teixeira vila-cova-de-alva
  Cantanhede|anca bolho cadima camarneira cantanhede cordinha corticeiro-de-cima covoes febres murtede ourenta outil pocarica portunhos sanguinheira sao-caetano sepins tocha vilamar
  Coimbra|almalagues almedina ameal antanhol antuzede arzila assafarge botao brasfemes castelo-viegas ceira cernache coimbra eiras lamarosa ribeira-de-frades santa-clara santa-cruz santo-antonio-dos-olivais sao-bartolomeu sao-joao-do-campo sao-martinho-de-arvore sao-martinho-do-bispo sao-paulo-de-frades sao-silvestre se-nova souselas taveiro torre-de-vilela torres-do-mondego trouxemil vil-de-matos
  Condeixa-a-Nova|anobra belide bem-da-fe condeixa-a-nova condeixa-a-velha ega furadouro sebal vila-seca zambujal
  Figueira da Foz|alhadas alqueidao bom-sucesso brenha buarcos ferreira-a-nova lavos maiorca marinha-das-ondas moinhos-da-gandara paiao quiaios santana sao-juliao-da-figueira-da-foz sao-pedro tavarede vila-verde
  Góis|alvares cadafaz colmeal gois vila-nova-do-ceira
  Lousã|casal-de-ermio foz-de-arouce gandaras lousa serpins vilarinho
  Mira|carapelhos mira praia-de-mira seixo
  Miranda do Corvo|lamas miranda-do-corvo rio-vide semide vila-nova
  Montemor-o-Velho|abrunheira arazede carapinheira ereira gatoes liceia meas-do-campo montemor-o-velho pereira santo-varao seixo-de-gatoes tentugal verride vila-nova-da-barca
  Oliveira do Hospital|aldeia-das-dez alvoco-das-varzeas avo bobadela ervedal lagares lagos-da-beira lajeosa lourosa meruge nogueira-do-cravo oliveira-do-hospital penalva-de-alva santa-ovaia sao-giao sao-paio-de-gramacos sao-sebastiao-da-feira seixo-da-beira travanca-de-lagos vila-franca-da-beira vila-pouca-da-beira
  Pampilhosa da Serra|cabril dornelas-do-zezere fajao-vidual janeiro-de-baixo pampilhosa-da-serra pessegueiro portela-do-fojo-machio unhais-o-velho
  Penacova|carvalho figueira-de-lorvao friumes lorvao oliveira-do-mondego paradela penacova sao-paio-de-mondego sao-pedro-de-alva sazes-do-lorvao travanca-do-mondego
  Penela|cumeeira espinhal podentes rabacal santa-eufemia sao-miguel
  Soure|alfarelos brunhos degracias figueiro-do-campo gesteira granja-do-ulmeiro pombalinho samuel soure tapeus vila-nova-de-ancos vinha-da-rainha
  Tábua|azere candosa carapinha covas covelo espariz meda-de-mouros midoes mouronho pinheiro-de-coja povoa-de-midoes sao-joao-da-boa-vista sinde tabua vila-nova-de-oliveirinha
  Vila Nova de Poiares|arrifana lavegadas poiares santo-andre sao-miguel-de-poiares
Évora
  Alandroal|alandroal capelins juromenha mina-do-bugalho nossa-senhora-da-conceicao nossa-senhora-do-loreto santiago-maior santo-antonio sao-bras-dos-matos sao-pedro terena
  Arraiolos|arraiolos gafanhoeira igrejinha sabugueiro santa-justa sao-gregorio sao-pedro vimieiro
  Borba|borba matriz orada rio-de-moinhos sao-bartolomeu
  Estremoz|ameixial arcos estremoz evora-monte gloria santa-maria santa-vitoria santo-andre santo-estevao sao-bento sao-bento-de-ana-loura sao-bento-do-cortico sao-domingos-de-ana-loura sao-lourenco-de-mamporcao veiros
  Évora|bacelo canaviais evora horta-das-figueiras malagueira nossa-senhora-da-boa-fe nossa-senhora-da-graca-do-divor nossa-senhora-da-tourega nossa-senhora-de-guadalupe nossa-senhora-de-machede santo-antao sao-bento-do-mato sao-mamede sao-mancos sao-miguel-de-machede sao-pedro sao-sebastiao-da-giesteira sao-vicente-do-pigeiro se senhora-da-saude torre-de-coelheiros
  Montemor-o-Novo|cabrela ciborro corticadas-de-lavre foros-de-vale-de-figueira lavre nossa-senhora-da-vila nossa-senhora-do-bispo santiago-do-escoural sao-cristovao silveiras
  Mora|brotas cabecao mora pavia
  Mourão|granja luz mourao
  Portel|alqueva amieira monte-do-trigo oriola portel santana sao-bartolomeu-do-outeiro vera-cruz
  Redondo|montoito redondo
  Reguengos de Monsaraz|campinho campo corval monsaraz reguengos-de-monsaraz
  Vendas Novas|landeira vendas-novas
  Viana do Alentejo|aguiar alcacovas viana-do-alentejo
  Vila Viçosa|bencatel ciladas nossa-senhora-da-conceicao pardais sao-bartolomeu
Faro
  Albufeira|albufeira ferreiras guia olhos-de-agua paderne
  Alcoutim|alcoutim gioes martim-longo pereiro vaqueiros
  Aljezur|aljezur bordeira odeceixe rogil
  Castro Marim|altura azinhal castro-marim odeleite
  Faro|conceicao estoi faro montenegro santa-barbara-de-nexe sao-pedro se
  Lagoa (Algarve)|carvoeiro estombar ferragudo lagoa parchal porches
  Lagos|barao-de-sao-joao bensafrim luz odiaxere sao-goncalo-de-lagos
  Loulé|almancil alte ameixial benafim boliqueime loule quarteira querenca salir sao-clemente sao-sebastiao tor
  Monchique|alferce marmelete monchique
  Olhão|fuseta moncarapacho olhao pechao quelfes
  Portimão|alvor mexilhoeira-grande portimao
  São Brás de Alportel|sao-bras-de-alportel
  Silves|alcantarilha algoz armacao-de-pera pera sao-bartolomeu-de-messines sao-marcos-da-serra silves tunes
  Tavira|cabanas-de-tavira cachopo conceicao luz-de-tavira santa-catarina-da-fonte-do-bispo santa-luzia santa-maria santiago santo-estevao tavira
  Vila do Bispo|barao-de-sao-miguel budens raposeira sagres vila-do-bispo
  Vila Real de Santo António|monte-gordo vila-nova-de-cacela vila-real-de-santo-antonio
Guarda
  Aguiar da Beira|aguiar-da-beira carapito corticada coruche dornelas eirado forninhos gradiz pena-verde pinheiro sequeiros souto-de-aguiar-da-beira valverde
  Almeida|ade aldeia-nova almeida amoreira azinhal cabreira castelo-bom castelo-mendo freineda freixo junca leomil malhada-sorda malpartida mesquitela mido miuzela monteperobolso nave-de-haver naves parada peva porto-de-ovelha sao-pedro-de-rio-seco senouras vale-da-mula vale-de-coelha valverde vilar-formoso
  Celorico da Beira|acores baracal cadafaz carrapichana casas-do-soeiro celorico cortico-da-serra forno-telheiro lajeosa-do-mondego linhares macal-do-chao mesquitela minhocal prados rapa ratoeira salgueirais santa-maria sao-pedro vale-de-azares velosa vide-entre-vinhas vila-boa-do-mondego
  Figueira de Castelo Rodrigo|algodres almofala castelo-rodrigo cinco-vilas colmeal escalhao escarigo figueira-de-castelo-rodrigo freixeda-do-torrao mata-de-lobos penha-de-aguia quinta-de-pero-martins reigada vale-de-afonsinho vermiosa vilar-de-amargo vilar-torpim
  Fornos de Algodres|algodres casal-vasco cortico figueiro-da-granja fornos-de-algodres fuinhas infias juncais maceira matanca muxagata queiriz sobral-pichorro vila-cha vila-ruiva vila-soeiro-do-chao
  Gouveia|aldeias arcozelo cativelos figueiro-da-serra folgosinho freixo-da-serra gouveia lagarinhos mangualde-da-serra melo moimenta-da-serra nabais nespereira pacos-da-serra ribamondego rio-torto sao-paio vila-cortes-da-serra vila-franca-da-serra vila-nova-de-tazem vinho
  Guarda|adao albardo aldeia-do-bispo aldeia-vicosa alvendre arrifana avelas-da-ribeira avelas-de-ambom benespera casal-de-cinza castanheira cavadoude codesseiro corujeira faia famalicao fernao-joanes goncalo goncalo-bocas guarda jarmelo-sao-miguel jarmelo-sao-pedro joao-antao macainhas marmeleiro meios mizarela monte-margarida panoias-de-cima pega pera-do-moco pero-soares porto-da-carne pousade ramela rocamondo rochoso santana-da-azinha sobral-da-serra trinta vale-de-estrela valhelhas vela videmonte vila-cortes-do-mondego vila-fernando vila-franca-do-deao vila-garcia vila-soeiro
  Manteigas|manteigas sameiro santa-maria sao-pedro vale-de-amoreira
  Meda|aveloso barreira carvalhal casteicao coriscada fonte-longa longroiva marialva meda outeiro-de-gatos pai-penela poco-do-canto prova rabacal ranhados vale-flor
  Pinhel|agregacao-das-freguesias-sul-de-pinhel alto-do-palurdo alverca-da-beira-bouca-cova atalaia ervedosa freixedas lamegal lameiras manigoto pala pinhel pinzio safurdao souro-pires terras-de-massueime valbom-bogalhal vale-do-coa vale-do-massueime vascoveiro
  Sabugal|aguas-belas aldeia-da-ponte aldeia-da-ribeira aldeia-de-santo-antonio aldeia-do-bispo aldeia-velha alfaiates badamalos baracal bendada bismula casteleiro cerdeira foios forcalhos lajeosa lomba malcata moita nave pena-lobo pousafoles-do-bispo quadrazais quintas-de-sao-bartolomeu rapoula-do-coa rebolosa rendo ruivos ruvina sabugal santo-estevao seixo-do-coa sortelha souto vale-das-eguas vale-de-espinho vale-longo vila-boa vila-do-touro vilar-maior
  Seia|alvoco-da-serra cabeca carragozela folhadosa girabolhos lajes lapa-dos-dinheiros loriga paranhos pinhancos sabugueiro sameice sandomil santa-comba santa-eulalia santa-marinha santiago sao-martinho sao-romao sazes-da-beira seia teixeira torrozelo tourais travancinha valezim varzea-de-meruge vide vila-cova-a-coelheira
  Trancoso|aldeia-nova carnicaes castanheira cogula cotimos feital fiaes freches granja guilheiro moimentinha moreira-de-rei palhais povoa-do-concelho reboleiro rio-de-mel santa-maria sao-pedro sebadelhe-da-serra souto-maior tamanhos terrenho torre-do-terrenho torres trancoso valdujo vale-do-seixo vila-franca-das-naves vila-garcia vilares
  Vila Nova de Foz Côa|almendra castelo-melhor cedovim chas custoias freixo-de-numao horta muxagata numao santa-comba sebadelhe seixas touca vila-nova-de-foz-coa
Leiria
  Alcobaça|alcobaca alfeizerao aljubarrota alpedriz barrio benedita cela coz evora-de-alcobaca maiorga martinganca montes pataias sao-martinho-do-porto turquel vestiaria vimeiro
  Alvaiázere|almoster alvaiazere macas-de-dona-maria pelma pussos-sao-pedro
  Ansião|alvorge ansiao avelar chao-de-couce pousaflores santiago-da-guarda
  Batalha|batalha golpilheira reguengo-do-fetal sao-mamede
  Bombarral|bombarral carvalhal po rolica vale-covo
  Caldas da Rainha|a-dos-francos alvorninha caldas-da-rainha-nossa-senhora-do-populo caldas-da-rainha-santo-onofre carvalhal-benfeito coto foz-do-arelho landal nadadouro salir-de-matos salir-do-porto santa-catarina sao-gregorio serra-do-bouro tornada vidais
  Castanheira de Pera|castanheira-de-pera coentral
  Figueiró dos Vinhos|aguda arega bairradas campelo figueiro-dos-vinhos
  Leiria|amor arrabal azoia bajouca barosa barreira bidoeira-de-cima boa-vista caranguejeira carreira carvide chainca coimbrao colmeias cortes leiria maceira marrazes memoria milagres monte-real monte-redondo ortigosa parceiros pousos regueira-de-pontes santa-catarina-da-serra santa-eufemia souto-da-carpalhosa
  Marinha Grande|marinha-grande moita vieira-de-leiria
  Nazaré|famalicao nazare valado-dos-frades
  Óbidos|a-dos-negros amoreira gaeiras olho-marinho santa-maria sao-pedro sobral-da-lagoa usseira vau
  Pedrógão Grande|graca pedrogao-grande vila-facaia
  Peniche|atouguia-da-baleia ferrel peniche serra-d-el-rei
  Pombal|abiul albergaria-dos-doze almagreira carnide carrico guia ilha lourical mata-mourisca meirinhas pelariga pombal redinha santiago-de-litem sao-simao-de-litem vermoil vila-ca
  Porto de Mós|alcaria alqueidao-da-serra alvados arrimal calvaria-de-cima juncal mendiga mira-de-aire pedreiras porto-de-mos-sao-joao-baptista sao-bento sao-pedro serro-ventoso
Lisboa
  Alenquer|abrigada aldeia-galega-da-merceana aldeia-gavinha alenquer cabanas-de-torres cadafais carnota carregado meca olhalvo ota pereiro-de-palhacana ribafria santo-estevao triana ventosa vila-verde-dos-francos
  Amadora|aguas-livres alfragide encosta-do-sol falagueira-venda-nova mina-de-agua venteira
  Arruda dos Vinhos|arranho arruda-dos-vinhos cardosas s-tiago-dos-velhos
  Azambuja|alcoentre aveiras-de-baixo aveiras-de-cima azambuja macussa manique-do-intendente vale-do-paraiso vila-nova-da-rainha vila-nova-de-sao-pedro
  Cadaval|alguber cadaval cercal figueiros lamas painho peral pero-moniz vermelha vilar
  Cascais|alcabideche carcavelos cascais estoril parede sao-domingos-de-rana
  Lisboa|ajuda alcantara alvalade areeiro arroios avenidas-novas beato belem benfica campo-de-ourique campolide carnide estrela lumiar marvila misericordia olivais parque-das-nacoes penha-de-franca santa-clara santa-maria-maior santo-antonio sao-domingos-de-benfica sao-vicente
  Loures|apelacao bobadela bucelas camarate fanhoes frielas loures lousa moscavide portela prior-velho sacavem santa-iria-de-azoia santo-antao santo-antonio-dos-cavaleiros sao-joao-da-talha sao-juliao-do-tojal unhos
  Lourinhã|atalaia lourinha marteleira miragaia moita-dos-ferreiros moledo reguengo-grande ribamar santa-barbara sao-bartolomeu-dos-galegos vimeiro
  Mafra|azueira carvoeira cheleiros encarnacao enxara-do-bispo ericeira gradil igreja-nova mafra malveira milharado santo-estevao-das-gales santo-isidoro sao-miguel-de-alcainca sobral-da-abelheira venda-do-pinheiro vila-franca-do-rosario
  Odivelas|canecas famoes odivelas olival-basto pontinha povoa-de-santo-adriao ramada
  Oeiras|alges barcarena carnaxide caxias cruz-quebrada-dafundo linda-a-velha oeiras paco-de-arcos porto-salvo queijas sao-juliao-da-barra
  Sintra|agualva algueirao-mem-martins almargem-do-bispo belas cacem casal-de-cambra colares massama mira-sintra monte-abraao montelavar pero-pinheiro queluz rio-de-mouro santa-maria sao-joao-das-lampas sao-marcos sao-martinho sao-miguel sao-pedro-de-penaferrim sintra terrugem
  Sobral de Monte Agraço|santo-quintino sapataria sobral-de-monte-agraco
  Torres Vedras|a-dos-cunhados campelos carmoes carvoeira dois-portos freiria maceira matacaes maxial monte-redondo outeiro-da-cabeca ponte-do-rol ramalhal runa santa-maria sao-pedro sao-pedro-da-cadeira silveira turcifal ventosa
  Vila Franca de Xira|alhandra alverca-do-ribatejo cachoeiras calhandriz castanheira-do-ribatejo forte-da-casa povoa-de-santa-iria sao-joao-dos-montes sobralinho vialonga vila-franca-de-xira
Madeira
  Calheta|arco-da-calheta calheta estreito-da-calheta faja-da-ovelha jardim-do-mar paul-do-mar ponta-do-pargo prazeres
  Câmara de Lobos|camara-de-lobos curral-das-freiras estreito-de-camara-de-lobos jardim-da-serra quinta-grande
  Funchal|funchal imaculado-coracao-de-maria monte santa-luzia santa-maria-maior santo-antonio sao-goncalo sao-martinho sao-pedro sao-roque se
  Machico|agua-de-pena canical machico porto-da-cruz santo-antonio-da-serra
  Ponta do Sol|canhas madalena-do-mar ponta-do-sol
  Porto Moniz|achadas-da-cruz porto-moniz ribeira-da-janela seixal
  Porto Santo|porto-santo
  Ribeira Brava|campanario ribeira-brava serra-de-agua tabua
  Santa Cruz|camacha canico gaula santa-cruz santo-antonio-da-serra
  Santana|arco-de-sao-jorge faial ilha santana sao-jorge sao-roque-do-faial
  São Vicente|boa-ventura ponta-delgada sao-vicente
Portalegre
  Alter do Chão|alter-do-chao chancelaria cunheira seda
  Arronches|assuncao esperanca mosteiros
  Avis|alcorrego aldeia-velha avis barros benavila ervedal figueira maranhao valongo
  Campo Maior|nossa-senhora-da-expectacao nossa-senhora-da-graca-dos-degolados sao-joao-baptista
  Castelo de Vide|meadas nossa-senhora-da-graca-de-povoa santa-maria-da-devesa santiago-maior sao-joao-baptista
  Crato|aldeia-da-mata crato flor-da-rosa gafete martires monte-da-pedra vale-do-peso
  Elvas|ajuda alcacova assuncao barbacena caia salvador santa-eulalia santo-ildefonso sao-bras sao-lourenco sao-pedro sao-vicente terrugem ventosa vila-boim vila-fernando
  Fronteira|cabeco-de-vide fronteira sao-saturnino
  Gavião|atalaia belver comenda gaviao margem
  Marvão|beira santa-maria-de-marvao santo-antonio-das-areias sao-salvador-da-aramenha
  Monforte|assumar monforte santo-aleixo vaiamonte
  Nisa|alpalhao amieira-do-tejo arez espirito-santo montalvao nossa-senhora-da-graca santana sao-matias sao-simao tolosa
  Ponte de Sor|foros-de-arrao galveias longomel montargil ponte-de-sor tramaga vale-de-acor
  Portalegre|alagoa alegrete carreiras fortios reguengo ribeira-de-nisa sao-juliao sao-lourenco se urra
  Sousel|cano casa-branca santo-amaro sousel
Porto
  Amarante|aboadela aboim amarante ansiaes bustelo canadelo candemil carneiro carvalho-de-rei cepelos chapa de-baixo figueiro fregim freixo-de-cima fridao gatao gondar gouveia jazente lomba louredo lufrei madalena mancelos olo padronelo rebordelo salvador-do-monte sanche santa-cristina santiago sao-goncalo sao-simao teloes travanca varzea vila-caiz vila-cha-do-marao vila-garcia vila-mea
  Baião|ancede baiao campelo frende gestaco gove grilo loivos-da-ribeira loivos-do-monte mesquinhata ovil ribadouro santa-cruz-do-douro santa-leocadia santa-marinha-do-zezere sao-tome-de-covelas teixeira teixeiro tresouras valadares viariz
  Felgueiras|aiao airaes borba-de-godim caramos friande idaes jugueiros lagares lordelo macieira-da-lixa margaride moure pedreira penacova pinheiro pombeiro-de-ribavizela rande refontoura regilde revinhade santa-eulalia santao sao-jorge sendim sernande sousa torrados unhao varzea varziela vila-cova-da-lixa vila-fria vila-verde vizela
  Gondomar|baguim-do-monte covelo fanzeres foz-do-sousa gondomar jovim lomba medas melres rio-tinto sao-cosme sao-pedro-da-cova valbom
  Lousada|alentem alvarenga aveleda barrosas boim caide-de-rei casais cernadelo covas cristelos figueiras lodares lousada lustosa macieira meinedo nespereira nevogilde nogueira ordem pias santa-margarida santo-estevao sao-miguel silvares sousela torno vilar-do-torno
  Maia|aguas-santas castelo-da-maia cidade-da-maia folgosa milheiros moreira nogueira pedroucos sao-pedro-fins silva-escura vila-nova-da-telha
  Marco de Canaveses|aliviada alpendorada avessadas banho bem-viver carvalhosa constance folhada livracao manhuncelos marco maureles pacos-de-gaiolo paredes-de-viadores penha-longa rosem sande santo-isidoro sao-lourenco-do-douro soalhaes sobretamega tabuado torrao varzea vila-boa-de-quires vila-boa-do-bispo
  Matosinhos|custoias guifoes lavra leca-da-palmeira leca-do-balio matosinhos perafita santa-cruz-do-bispo sao-mamede-de-infesta senhora-da-hora
  Paços de Ferreira|arreigada carvalhosa codessos eiriz ferreira figueiro frazao freamunde lamoso meixomil modelos pacos-de-ferreira penamaior raimonda sanfins-de-ferreira seroa
  Paredes|aguiar-de-sousa astromil baltar beire cete cristelo duas-igrejas gandra lordelo louredo parada-de-todeia paredes rebordosa recarei sobreira sobrosa vandoma vilela
  Penafiel|abragao boelhe bustelo cabeca-santa canelas capela casteloes croca duas-igrejas eja figueira fonte-arcada galegos guilhufe irivo lagares luzim oldroes paco-de-sousa penafiel perozelo rans recezinhos rio-de-moinhos rio-mau sao-mamede sao-martinho sebolido termas-de-sao-vicente urro valpedre vila-cova
  Porto|aldoar bonfim campanha cedofeita foz-do-douro lordelo-do-ouro massarelos miragaia nevogilde paranhos ramalde santo-ildefonso sao-nicolau se vitoria
  Póvoa de Varzim|agucadoura amorim argivai aver-o-mar balazar beiriz estela laundos navais povoa-de-varzim rates terroso
  Santo Tirso|agrela agua-longa areias aves burgaes carreira couto guimarei lama lamelas monte-cordova negrelos palmeira rebordoes refojos-de-riba-de-ave reguenga roriz santa-cristina santo-tirso sao-miguel sao-tome sequeiro vila-nova-do-campo vilarinho
  Trofa|alvarelhos bougado coronado covelas guidoes muro santiago sao-mamede sao-martinho sao-romao
  Valongo|alfena campo ermesinde sobrado valongo
  Vila do Conde|arcos arvore aveleda azurara bagunte canidelo fajozes ferreiro fornelo giao guilhabreu junqueira labruge macieira-da-maia malta mindelo modivas mosteiro outeiro-maior parada retorta rio-mau tougues touguinha touguinho vairao vila-cha vila-do-conde vilar vilar-de-pinheiro
  Vila Nova de Gaia|arcozelo avintes canelas canidelo crestuma grijo gulpilhares lever madalena mafamude olival oliveira-do-douro pedroso perosinho sandim santa-marinha sao-felix-da-marinha sao-pedro-da-afurada seixezelo sermonde serzedo valadares vilar-de-andorinho vilar-do-paraiso
Santarém
  Abrantes|abrantes aldeia-do-mato alferrarede alvega bemposta carvalhal concavada fontes martinchel mouriscas pego rio-de-moinhos rossio-ao-sul-do-tejo sao-facundo sao-joao sao-miguel-do-rio-torto sao-vicente souto tramagal vale-das-mos
  Alcanena|alcanena bugalhos espinheiro louriceira malhou minde moitas-venda monsanto serra-de-santo-antonio vila-moreira
  Almeirim|almeirim benfica-do-ribatejo fazendas-de-almeirim raposa
  Alpiarça|alpiarca
  Benavente|barrosa benavente samora-correia santo-estevao
  Cartaxo|cartaxo ereira lapa pontevel valada vale-da-pedra vale-da-pinta vila-cha-de-ourique
  Chamusca|carregueira chamusca chouto parreira pinheiro-grande ulme vale-de-cavalos
  Constância|constancia montalvo santa-margarida-da-coutada
  Coruche|biscainho branca coruche couco erra fajarda santana-do-mato sao-jose-da-lamarosa
  Entroncamento|nossa-senhora-de-fatima sao-joao-baptista
  Ferreira do Zêzere|aguas-belas areias beco chaos ferreira-do-zezere igreja-nova-do-sobral nossa-senhora-do-pranto pias
  Golegã|azinhaga golega pombalinho
  Mação|aboboreira amendoa cardigos carvoeiro envendos macao ortiga penhascoso
  Ourém|alburitel atouguia casal-dos-bernardos caxarias cercal espite fatima formigais freixianda gondemaria matas nossa-senhora-da-piedade nossa-senhora-das-misericordias olival ribeira-do-farrio rio-de-couros seica urqueira
  Rio Maior|alcobertas arrouquelas arruda-dos-pisoes asseiceira assentiz azambujeira fraguas malaqueijo marmeleira outeiro-da-corticada ribeira-de-sao-joao rio-maior sao-joao-da-ribeira sao-sebastiao
  Salvaterra de Magos|foros-de-salvaterra gloria-do-ribatejo granho marinhais muge salvaterra-de-magos
  Santarém|abitureiras abra achete alcanede alcanhoes almoster amiais-de-baixo arneiro-das-milharicas azoia-de-baixo azoia-de-cima casevel cidade-de-santarem gancaria mocarria pernes povoa-da-isenta povoa-de-santarem romeira sao-vicente-do-paul tremes vale-de-figueira vale-de-santarem vaqueiros varzea
  Sardoal|alcaravela santiago-de-montalegre sardoal valhascos
  Tomar|alem-da-ribeira alviobeira asseiceira beselga carregueiros casais junceira madalena olalhas paialvo pedreira sabacheira santa-maria-dos-olivais sao-joao-baptista sao-pedro-de-tomar serra tomar
  Torres Novas|alcorochel assentiz brogueira chancelaria lapas meia-via olaia paco parceiros-de-igreja pedrogao riachos ribeira-branca salvador santa-maria santiago sao-pedro torres-novas zibreira
  Vila Nova da Barquinha|atalaia praia-do-ribatejo tancos vila-nova-da-barquinha
Setúbal
  Alcácer do Sal|alcacer-do-sal comporta santa-maria-do-castelo santa-susana santiago sao-martinho torrao
  Alcochete|alcochete samouco sao-francisco
  Almada|almada cacilhas caparica charneca-de-caparica costa-da-caparica cova-da-piedade feijo laranjeiro pragal sobreda trafaria
  Barreiro|alto-do-seixalinho barreiro coina lavradio palhais santo-andre santo-antonio-da-charneca verderena
  Grândola|azinheira-dos-barros carvalhal grandola melides santa-margarida-da-serra sao-mamede-do-sadao
  Moita|alhos-vedros baixa-da-banheira gaio-rosario moita sarilhos-pequenos vale-da-amoreira
  Montijo|afonsoeiro alto-estanqueiro-jardia atalaia canha montijo pegoes sarilhos-grandes
  Palmela|marateca palmela pinhal-novo poceirao quinta-do-anjo
  Santiago do Cacém|abela alvalade cercal ermidas-sado santa-cruz santiago-do-cacem santo-andre sao-bartolomeu-da-serra sao-domingos sao-francisco-da-serra vale-de-agua
  Seixal|amora arrentela corroios fernao-ferro paio-pires seixal
  Sesimbra|castelo quinta-do-conde santiago sesimbra
  Setúbal|azeitao gambia-pontes-alto-da-guerra nossa-senhora-da-anunciada sado santa-maria-da-graca sao-juliao sao-lourenco sao-sebastiao sao-simao setubal
  Sines|porto-covo sines
Viana do Castelo
  Arcos de Valdevez|aboim-das-chocas aguia alvora arcos-de-valdevez azere cabana-maior cabreiro carralcova cendufe couto eiras ermelo extremo gavieira giela gondoriz grade guilhadeses jolda loureda madalena mei miranda monte-redondo oliveira paco padreiro padroso parada portela prozelo rio-cabrao rio-de-moinhos rio-frio sa sabadim salvador santa-cristina santa-maria santar sao-cosme sao-damiao sao-jorge sao-paio sao-vicente senharei sistelo soajo souto tabaco tavora vale vila-fonche vilela
  Caminha|ancora arga argela azevedo baixo caminha cima cristelo dem gondar lanhelas matriz moledo orbacem riba-de-ancora sao-joao seixas venade vila-praia-de-ancora vilar-de-mouros vilarelho vile
  Melgaço|alvaredo castro-laboreiro chaviaes cousso cristoval cubalhao fiaes gave lamas-de-mouro pacos paderne parada-do-monte penso prado remoaes roussas sao-paio vila
  Monção|abedim anhoes badim barbeita barrocas bela cambeses ceivaes cortes lapela lara longos-vales lordelo luzio mazedo merufe messegaes moncao moreira parada pias pinheiros podame portela riba-de-mouro sa sago segude taias tangil troporiz troviscoso trute valadares
  Paredes de Coura|agualonga bico castanheira cossourado coura cristelo cunha ferreira formariz infesta insalde linhares mozelos padornelo parada paredes-de-coura porreiras resende romarigaes rubiaes vascoes
  Ponte da Barca|azias boivaes bravaes britelo crasto cuide-de-vila-verde entre-ambos-os-rios ermida germil grovelas lavradas lindoso nogueira oleiros paco-vedro-de-magalhaes ponte-da-barca ruivos salvador sampriz santiago sao-joao-baptista sao-lourenco sao-pedro sao-tome touvedo vade vila-cha vila-nova-de-muia
  Ponte de Lima|anais arca arcozelo ardegao barrio beiral-do-lima bertiandos boalhosa brandara cabacos cabracao calheiros calvelo cepoes correlha estoraos facha feitosa fojo-lobal fontao fornelos freixo friastelas gaifar gandra gemieira gondufe labruja labrujo mato moreira-do-lima navio poiares ponte-de-lima queijada rebordoes refoios-do-lima rendufe ribeira sa sandiaes santa-comba santa-cruz-do-lima santa-maria sao-pedro-d-arcos seara serdedelo souto vilar-das-almas vilar-do-monte vitorino-das-donas vitorino-dos-piaes
  Valença|arao boivao cerdal cristelo-covo fontoura friestas gandra ganfei gondomil sanfins sao-juliao sao-pedro-da-torre silva taiao valenca verdoejo
  Viana do Castelo|afife alvaraes amonde anha areosa barroselas cardielos carreco carvoeiro castelo-do-neiva chafe darque deao deocriste freixieiro-de-soutelo geraz-do-lima lanheses mazarefes meadela meixedo monserrate montaria moreira mujaes nogueira outeiro perre portela-susa santa-leocadia santa-maria santa-maria-maior santa-marta-de-portuzelo sao-romao-de-neiva serreleis subportela torre viana-do-castelo vila-de-punhe vila-franca vila-fria vila-mou vilar-de-murteda
  Vila Nova de Cerveira|campos candemil cornes covas gondar gondarem loivo lovelhe mentrestido nogueira reboreda sapardos sopo vila-mea vila-nova-de-cerveira
Vila Real
  Alijó|alijo amieiro carlao casal-de-loivos castedo cotas favaios pegarinhos pinhao populo ribalonga sanfins-do-douro santa-eugenia sao-mamede-de-ribatua vale-de-mendiz vila-cha vila-verde vilar-de-macada vilarinho-de-cotas
  Boticas|alturas-do-barroso ardaos beca bobadela boticas cerdedo codessoso covas-do-barroso curros dornelas fiaes-do-tamega granja pinho sapiaos vilar viveiro
  Chaves|aguas-frias anelhe arcosso bobadela bustelo calvao cela cimo-de-vila-da-castanheira curalha eiras ervededo faioes lama-de-arcos loivos madalena mairos moreiras nogueira-da-montanha oura outeiro-seco paradela planalto-de-monforte povoa-de-agracoes redondelo roriz samaioes sanfins sanjurge santa-cruz-trindade santa-leocadia santa-maria-maior santo-antonio-de-monforte santo-estevao sao-juliao-de-montenegro sao-pedro-de-agostem sao-vicente seara-velha selhariz soutelinho-da-raia soutelo travancas tronco uniao-das-freguesias-de-oucidres uniao-das-freguesias-de-vidago vale-de-anta vidago vila-verde-da-raia vilar-de-nantes vilarelho-da-raia vilarinho-das-paranheiras vilas-boas vilela-do-tamega vilela-seca
  Mesão Frio|barqueiros cidadelhe mesao-frio oliveira santo-andre vila-marim
  Mondim de Basto|atei bilho campanho ermelo paradanca pardelhas sao-cristovao-de-mondim-de-basto vilar-de-ferreiros
  Montalegre|cabril cambeses-do-rio cervos cha contim covelaes covelo-do-geres donoes ferral fervidelas fiaes gralhas meixedo meixide montalegre morgade mourilhe negroes outeiro padornelos padroso paradela pitoes-das-junias pondras reigoso salto santo-andre sarraquinhos sezelhe solveira tourem venda-nova viade-de-baixo vila-da-ponte vilar-de-perdizes
  Murça|candedo carva fiolhoso jou murca noura palheiros valongo-de-milhais vilares
  Peso da Régua|canelas covelinhas fontelas galafura godim loureiro moura-morta peso-da-regua poiares sedielos vilarinho-dos-freires vinhos
  Ribeira de Pena|alvadia canedo cerva limoes ribeira-de-pena salvador santa-marinha santo-aleixo-de-alem-tamega
  Sabrosa|celeiros covas-do-douro gouvaes-do-douro gouvinhas pacos parada-de-pinhao paradela-de-guiaes provesende sabrosa sao-cristovao-do-douro sao-lourenco-de-ribapinhao sao-martinho-de-antas souto-maior torre-do-pinhao vilarinho-de-sao-romao
  Santa Marta de Penaguião|alvacoes-do-corgo cumieira fontes fornelos lobrigos louredo medroes sanhoane sao-joao-baptista sao-miguel sever
  Valpaços|agua-reves algeriz alvarelhos barreiros boucoaes canaveses carrazedo-de-montenegro crasto curros ervoes fiaes fornos-do-pinhal frioes lebucao nozelos padrela possacos rio-torto sanfins santa-maria-de-emeres santa-valha santiago-da-ribeira-de-alhariz sao-joao-da-corveira sao-pedro-de-veiga-de-lila serapicos sonim tazem tinhela vales valpacos vassal veiga-de-lila vilarandelo
  Vila Pouca de Aguiar|alfarela-de-jales alvao bornes-de-aguiar bragado capeludos parada-de-monteiros pensalvos sabroso-de-aguiar soutelo-de-aguiar teloes tresminas valoura vila-pouca-de-aguiar vreia-de-bornes vreia-de-jales
  Vila Real|abacas adoufe andraes arroios borbela campea constantim ermida folhadela guiaes justes lamares lamas-de-olo lordelo mateus mondroes moucos nogueira parada-de-cunhos pena quinta sao-tome-do-castelo torgueda vale-de-nogueiras vila-cova vila-marim vila-real vilarinho-de-samarda
Viseu
  Armamar|aldeias aricera armamar cimbres folgosa fontelo goujoim queimada queimadela santa-cruz santiago santo-adriao sao-cosmado sao-martinho-das-chas sao-romao vacalar vila-seca
  Carregal do Sal|beijos cabanas-de-viriato carregal-do-sal oliveira-do-conde parada
  Castro Daire|almofala alva cabril castro-daire cujo ermida ester gafanhao gosende mamouros mezio moes moledo monteiras moura-morta parada-de-ester pepim picao pinheiro reriz ribolhos sao-joaninho
  Cinfães|alhoes bustelo cinfaes espadanedo ferreiros-de-tendais fornelos gralheira moimenta nespereira oliveira-do-douro ramires santiago-de-piaes sao-cristovao-de-nogueira souselo tarouquela tendais travanca
  Lamego|almacave avoes bigorne britiande cambres cepoes ferreirim ferreiros-de-avoes figueira lalim lamego lazarim magueija meijinhos melcoes parada-do-bispo penajoia penude pretarouca samodaes sande se valdigem varzea-de-abrunhais vila-nova-de-souto-d-el-rei
  Mangualde|abrunhosa-a-velha alcafache chas cunha-alta cunha-baixa espinho fornos-de-maceira-dao freixiosa lobelhe-do-mato mangualde mesquitela moimenta-de-maceira-dao povoa-de-cervaes quintela-de-azurara santiago-de-cassurraes sao-joao-da-fresta tavares travanca varzea
  Moimenta da Beira|aldeia-de-nacomba alvite arcozelos ariz baldos cabacos caria castelo leomil moimenta-da-beira nagosa paradinha passo pera-velha peva sarzedo segoes sever vila-da-rua vilar
  Mortágua|almaca cercosa cortegaca espinho marmeleira mortagua pala sobral trezoi vale-de-remigio
  Nelas|aguieira canas-de-senhorim carvalhal-redondo lapa-do-lobo moreira nelas santar senhorim vilar-seco
  Oliveira de Frades|arca arcozelo-das-maias destriz oliveira-de-frades pinheiro reigoso ribeiradio sao-joao-da-serra sao-vicente-de-lafoes sejaes souto-de-lafoes varzielas
  Penalva do Castelo|antas castelo-de-penalva esmolfe germil insua lusinde matela pindo real sezures trancozelos vila-cova-do-covelo-mareco
  Penedono|antas beselga castainco granja ourozinho penedono penela-da-beira povoa-de-penela souto
  Resende|anreade barro carquere feirao felgueiras freigil miomaes ovadas panchorra paus resende sao-cipriano sao-joao-de-fontoura sao-martinho-de-mouros sao-romao-de-aregos
  Santa Comba Dão|couto-do-mosteiro nagozela ovoa pinheiro-de-azere santa-comba-dao sao-joaninho sao-joao-de-areias treixedo vimieiro
  São João da Pesqueira|castanheiro-do-sul ervedosa-do-douro espinhosa nagozelo-do-douro paredes-da-beira pereiros riodades sao-joao-da-pesqueira soutelo-do-douro trevoes vale-de-figueira valongo-dos-azeites varzea-de-trevoes vilarouco
  São Pedro do Sul|baioes bordonhos candal carvalhais covas-do-rio figueiredo-de-alva manhouce pindelo-dos-milagres pinho santa-cruz-da-trapa sao-cristovao-de-lafoes sao-felix sao-martinho-das-moitas sao-pedro-do-sul serrazes sul valadares varzea vila-maior
  Sátão|aguas-boas avelal decermilo ferreira-de-aves forles mioma rio-de-moinhos romas sao-miguel-de-vila-boa satao silva-de-cima vila-longa
  Sernancelhe|arnas carregal chosendo cunha escurquela faia ferreirim fonte-arcada freixinho granjal lamosa macieira penso quintela sarzeda sernancelhe vila-da-ponte
  Tabuaço|adorigo arcos barcos chavaes desejosa granja-do-tedo granjinha longa paradela pereiro pinheiros santa-leocadia sendim tabuaco tavora vale-de-figueira valenca-do-douro
  Tarouca|dalvares gouviaes granja-nova mondim-da-beira salzedas sao-joao-de-tarouca tarouca ucanha varzea-da-serra vila-cha-da-beira
  Tondela|barreiro-de-besteiros campo-de-besteiros canas-de-santa-maria caparrosa casteloes dardavaz ferreiros-do-dao guardao lajeosa-do-dao lobao-da-beira molelos mosteirinho mosteiro-de-fraguas mouraz nandufe parada-de-gonta sabugosa santiago-de-besteiros sao-joao-do-monte sao-miguel-do-outeiro silvares tonda tondela tourigo vila-nova-da-rainha vilar-de-besteiros
  Vila Nova de Paiva|alhais fraguas pendilhe queiriga touro vila-cova-a-coelheira vila-nova-de-paiva
  Viseu|abraveses barreiros boa-aldeia bodiosa calde campo cavernaes cepoes cota coutos-de-viseu farminhao fragosela freguesia-de-fail lordosa mundao orgens povolide ranhados repeses ribafeita rio-de-loba santos-evos sao-cipriano sao-joao-de-lourosa sao-pedro-de-france sao-salvador silgueiros torredeita vil-de-souto vila-cha-de-sa viseu
  Vouzela|alcofra cambra campia carvalhal-de-vermilhas fatauncos figueiredo-das-donas fornelo-do-monte pacos-de-vilharigues queira sao-miguel-do-mato ventosa vouzela
`;
