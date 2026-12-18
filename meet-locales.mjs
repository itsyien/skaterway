// Each row pairs the complete published string with fr-CA and Simplified Chinese.
// No IDs or partial matches. New or amended wording stays in the source language
// until reviewed. Bare numerical age bands are shared by all languages.
function translations(rows) {
  return new Map(rows.map(([original, fr, zh]) => [original, { fr, zh }]));
}

const purpose = translations([
  [
    "Single-distance racing for developing juniors and neo-seniors, seeded by ability.",
    "Épreuves par distance pour les juniors et les néo-seniors en développement, avec regroupement par niveau.",
    "为处于发展阶段的青年组和新晋成年组选手举办单项赛，按水平分组。",
  ],
  [
    "Select Ontario’s short track team for the Canada Winter Games.",
    "Sélection de l’équipe ontarienne de courte piste pour les Jeux d’hiver du Canada (Canada Winter Games).",
    "选拔代表安大略省参加加拿大冬季运动会（Canada Winter Games）的短道速滑队员。",
  ],
  [
    "Introductory races for young skaters and novices.",
    "Initiation à la compétition pour les jeunes et les débutants.",
    "面向年轻选手和初学者的入门赛。",
  ],
  [
    "Mixed racing by ability with relays if time permits.",
    "Courses mixtes par niveau, avec des relais si le temps le permet.",
    "按水平分组进行男女混合赛。时间允许时加设接力赛。",
  ],
  [
    "Ability-seeded racing in separate gender categories.",
    "Courses par niveau, avec des catégories féminines et masculines distinctes.",
    "男女分组比赛，各组再按水平编排。",
  ],
  [
    "Two individual distances and a two-person relay.",
    "Deux épreuves individuelles et un relais en duo.",
    "两个不同距离的个人项目和一项双人接力赛。",
  ],
  [
    "National racing experience and qualification for the Canada Cup Final and Junior Final.",
    "Acquérir de l’expérience à l’échelle nationale et se qualifier pour la finale de la Coupe Canada (Canada Cup Final) et la finale junior (Junior Final).",
    "积累全国比赛经验，争取加拿大杯总决赛（Canada Cup Final）和青年组总决赛（Junior Final）的参赛资格。",
  ],
  [
    "Individual distance medals and national ranking points for National and NextGen team selection.",
    "Médailles par distance et points au classement national en vue de la sélection des équipes nationale et NextGen.",
    "争夺各单项奖牌，获取用于国家队和 NextGen 队选拔的全国排名积分。",
  ],
  [
    "Develop tactical racing skills for the high-performance pathway.",
    "Perfectionner les tactiques de course pour progresser vers le haut niveau.",
    "提升临场战术能力，为参加高水平比赛打基础。",
  ],
  [
    "Mixed racing by ability with cumulative points.",
    "Courses mixtes par niveau avec cumul des points.",
    "按水平分组进行男女混合赛，积分累计计算。",
  ],
  [
    "Build racing experience in the Alberta short track series.",
    "Acquérir de l’expérience en compétition dans le cadre de la série albertaine de courte piste.",
    "通过阿尔伯塔省短道速滑系列赛积累比赛经验。",
  ],
  [
    "Ladder races with groups adjusted after each distance.",
    "Courses en échelle avec révision des groupes après chaque distance.",
    "采用升降组赛制，每个距离的比赛结束后重新分组。",
  ],
  [
    "A full day of club racing for the Coyote Cup.",
    "Une journée complète de courses entre clubs pour la Coyote Cup.",
    "各俱乐部通过全天的比赛争夺 Coyote Cup。",
  ],
  [
    "Combined East and West provincial racing.",
    "Compétition provinciale réunissant les régions de l’Est et de l’Ouest.",
    "东、西两个赛区同场竞技的省级比赛。",
  ],
  [
    "Earn provincial ranking points and prepare for national youth and junior competitions.",
    "Accumuler des points au classement provincial et se préparer aux compétitions nationales des jeunes et des juniors.",
    "积累省级排名积分，为全国少年组和青年组比赛做准备。",
  ],
  [
    "Provincial individual and relay championships.",
    "Championnats provinciaux individuels et de relais.",
    "省锦标赛设个人项目和接力项目。",
  ],
  [
    "National age-group racing and a development camp.",
    "Compétition nationale par groupe d’âge et camp de développement.",
    "全国分龄赛及训练营。",
  ],
  [
    "National ranking final across six races, counting the four best finishes.",
    "Finale du classement national en six courses. Les quatre meilleurs résultats comptent.",
    "全国排名总决赛共滑六场，取成绩最好的四场计算排名。",
  ],
  [
    "Tactical racing within ability groups.",
    "Courses axées sur la tactique au sein de groupes de même niveau.",
    "按水平分组，比赛侧重战术运用。",
  ],
  [
    "Provincial circuit final and season celebration.",
    "Finale du circuit provincial et fête de fin de saison.",
    "省巡回赛总决赛及赛季庆祝活动。",
  ],
  [
    "Age-group finals with a 2000 m relay.",
    "Finales par groupe d’âge et relais de 2000 m.",
    "分龄决赛及 2000 米接力赛。",
  ],
]);

const eligibility = translations([
  [
    "Québec’s top 50 skaters per gender aged 14+, with invited skaters aged 13+. International guests also invited.",
    "Les 50 meilleures patineuses et les 50 meilleurs patineurs du Québec de 14 ans et plus, avec invitations dès 13 ans. Des athlètes de l’étranger sont aussi invités.",
    "魁北克省 14 岁及以上选手中，女子和男子各取前 50 名。13 岁及以上选手也可受邀参赛，另邀请国际选手参加。",
  ],
  [
    "ISU C1 and older, born before July 1, 2013. Provincial association or member-country registration required.",
    "Catégorie ISU C1 ou plus âgée. Il faut être né avant le 1er juillet 2013 et être inscrit auprès d’une association provinciale ou d’un pays membre.",
    "ISU C1 或更高年龄组，须在 2013 年 7 月 1 日前出生，并已在省级协会或成员国注册。",
  ],
  [
    "Ontario Games eligibility and a top-20 ranking in the gender category. Four alternates per category.",
    "Il faut satisfaire aux critères des Jeux de l’Ontario (Ontario Games) et se classer parmi les 20 premiers de sa catégorie féminine ou masculine. Quatre substituts par catégorie.",
    "须符合安大略省运动会（Ontario Games）的参赛条件，并在所属女子组或男子组中排名前 20。每组设四名替补。",
  ],
  [
    "SSO Club membership. Coach approval for older novices. Provincial circuit skaters are excluded. Also excludes Elite skaters.",
    "Adhésion SSO Club requise. Les débutants plus âgés doivent obtenir l’accord de leur entraîneur. Les athlètes des circuits provincial et Élite sont exclus.",
    "须具备 SSO Club 会员资格。年龄较大的初学者须经教练批准。省级巡回赛和精英组选手均不得参加。",
  ],
  [
    "SSO Competitive membership. Ages 9–29 need the applicable Provincial or Elite standard. Masters may enter with the membership.",
    "Adhésion SSO Competitive requise. De 9 à 29 ans, il faut atteindre la norme applicable du circuit provincial ou Élite. Pour les maîtres, cette adhésion suffit.",
    "须具备 SSO Competitive 会员资格。9 至 29 岁选手须达到相应的省级或精英组标准。大师组选手具备该会员资格即可报名。",
  ],
  [
    "Ages 13–29 with SSO Competitive membership and an Elite time. Regional Training Centre and former national skater provisions apply.",
    "De 13 à 29 ans, avec une adhésion SSO Competitive et un temps répondant à la norme Élite. Les dispositions relatives au Regional Training Centre et aux anciens athlètes de niveau national s’appliquent.",
    "13 至 29 岁，须具备 SSO Competitive 会员资格并达到精英组成绩标准。有关 Regional Training Centre 和原国家级选手的规定同样适用。",
  ],
  [
    "Ages 16 and over, including Masters. Competitive and recreational categories.",
    "16 ans et plus, incluant les maîtres. Volets compétitif et récréatif.",
    "16 岁及以上，包括大师组选手。设竞技组和休闲组。",
  ],
  [
    "SSO Club membership. Coach approval for older novices. Provincial circuit skaters are excluded. Central and Flex clubs only.",
    "Adhésion SSO Club requise. Les débutants plus âgés doivent obtenir l’accord de leur entraîneur. Les athlètes du circuit provincial sont exclus. Clubs des régions Central et Flex seulement.",
    "仅限 Central 和 Flex 赛区俱乐部。须具备 SSO Club 会员资格。年龄较大的初学者须经教练批准。省级巡回赛选手不得参加。",
  ],
  [
    "Entry by the published list of qualified skaters.",
    "Les inscriptions se font selon la liste publiée des athlètes qualifiés.",
    "按已公布的参赛资格名单报名。",
  ],
  [
    "Provincial association or member-country registration. Official competition times from July 1, 2025 through registration close.",
    "Inscription auprès d’une association provinciale ou d’un pays membre. Temps officiels réalisés en compétition du 1er juillet 2025 à la clôture des inscriptions.",
    "须在省级协会或成员国注册。采用 2025 年 7 月 1 日起至报名截止时的正式比赛成绩。",
  ],
  [
    "Ages 10–12. Participating regions — Outaouais, Laval, MTL Est, Montérégie, Centre, Appalaches, Est du Québec",
    "10 à 12 ans. Régions participantes — Outaouais, Laval, MTL Est, Montérégie, Centre, Appalaches, Est du Québec",
    "10 至 12 岁。参赛地区为 Outaouais、Laval、MTL Est、Montérégie、Centre、Appalaches 和 Est du Québec。",
  ],
  [
    "Ages 10–12. Participating regions — Laurentides, MTL Ouest, Mauricie, Capitale-Nationale, Saguenay-Lac-St-Jean",
    "10 à 12 ans. Régions participantes — Laurentides, MTL Ouest, Mauricie, Capitale-Nationale, Saguenay-Lac-St-Jean",
    "10 至 12 岁。参赛地区为 Laurentides、MTL Ouest、Mauricie、Capitale-Nationale 和 Saguenay-Lac-St-Jean。",
  ],
  [
    "SSO Competitive membership. Ages 9–12 or 13–29 outside the Elite circuit.",
    "Adhésion SSO Competitive requise. Athlètes de 9 à 12 ans ou de 13 à 29 ans hors du circuit Élite.",
    "须具备 SSO Competitive 会员资格。面向 9 至 12 岁选手，或未参加精英巡回赛的 13 至 29 岁选手。",
  ],
  [
    "Alberta skaters need current SSA and SSC Club Athlete membership or higher.",
    "Les athlètes de l’Alberta doivent détenir une adhésion en règle de catégorie Club Athlete ou supérieure auprès de SSA et de SSC.",
    "阿尔伯塔省选手须同时持有 SSA 和 SSC 的有效会员资格，级别须为 Club Athlete 或以上。",
  ],
  [
    "Western and Flex regions. SSO Club membership for ages 4–9 or older novices identified by a coach.",
    "Régions Western et Flex. Adhésion SSO Club requise pour les 4 à 9 ans ou les débutants plus âgés désignés par un entraîneur.",
    "面向 Western 和 Flex 赛区 4 至 9 岁选手，或由教练认定的年龄较大的初学者。须具备 SSO Club 会员资格。",
  ],
  [
    "Québec’s top 50 skaters per gender aged 14+, with invited skaters aged 13+.",
    "Les 50 meilleures patineuses et les 50 meilleurs patineurs du Québec de 14 ans et plus, avec invitations dès 13 ans.",
    "魁北克省 14 岁及以上选手中，女子和男子各取前 50 名。13 岁及以上选手也可受邀参赛。",
  ],
  [
    "SSO Club membership. Coach approval for older novices. Provincial circuit skaters are excluded. All Ontario clubs.",
    "Adhésion SSO Club requise. Les débutants plus âgés doivent obtenir l’accord de leur entraîneur. Les athlètes du circuit provincial sont exclus. Tous les clubs de l’Ontario sont admis.",
    "安大略省所有俱乐部均可参加。须具备 SSO Club 会员资格。年龄较大的初学者须经教练批准。省级巡回赛选手不得参加。",
  ],
  [
    "All ages and abilities.",
    "Tous les âges et tous les niveaux.",
    "不限年龄和水平。",
  ],
  [
    "Ages 10–12. Participating regions — Outaouais, Laurentides, Laval, MTL Ouest, MTL Est, Montérégie",
    "10 à 12 ans. Régions participantes — Outaouais, Laurentides, Laval, MTL Ouest, MTL Est, Montérégie",
    "10 至 12 岁。参赛地区为 Outaouais、Laurentides、Laval、MTL Ouest、MTL Est 和 Montérégie。",
  ],
  [
    "Ages 10–12. Participating regions — Centre, Mauricie, Appalaches, Capitale-Nationale, Est du Québec, Saguenay-Lac-St-Jean",
    "10 à 12 ans. Régions participantes — Centre, Mauricie, Appalaches, Capitale-Nationale, Est du Québec, Saguenay-Lac-St-Jean",
    "10 至 12 岁。参赛地区为 Centre、Mauricie、Appalaches、Capitale-Nationale、Est du Québec 和 Saguenay-Lac-St-Jean。",
  ],
  [
    "SSO Competitive membership. Ages 9–12 or 13–29 outside the Elite circuit. Masters racing is excluded.",
    "Adhésion SSO Competitive requise. Athlètes de 9 à 12 ans ou de 13 à 29 ans hors du circuit Élite. Aucune course pour les maîtres.",
    "须具备 SSO Competitive 会员资格。面向 9 至 12 岁选手，或未参加精英巡回赛的 13 至 29 岁选手。不设大师组比赛。",
  ],
  [
    "Ages 9–29 before July 1, 2026. Finish the season in Provincial and race at least twice across the Provincial circuit, Mid-Season Meet and Winter Short Track Open.",
    "Avoir de 9 à 29 ans avant le 1er juillet 2026 et terminer la saison sur le circuit provincial. Il faut avoir participé à au moins deux compétitions au total parmi celles du circuit provincial, le Mid-Season Meet et le Winter Short Track Open.",
    "2026 年 7 月 1 日前年龄为 9 至 29 岁，赛季结束时须属省级组。须在省级巡回赛、Mid-Season Meet 和 Winter Short Track Open 中累计参赛至少两次。",
  ],
  [
    "For skaters aged 13–19.",
    "Pour les athlètes de 13 à 19 ans.",
    "面向 13 至 19 岁选手。",
  ],
  [
    "Sanctioned race time before February 22, 2027. Exemption requests are due at least seven days before the entry deadline.",
    "Temps réalisé en compétition sanctionnée avant le 22 février 2027. Toute demande de dérogation doit être présentée au moins sept jours avant la date limite d’inscription.",
    "须在 2027 年 2 月 22 日前取得经认可的比赛成绩。豁免申请须在报名截止至少七天前提交。",
  ],
  [
    "Ages 13–29 before July 1, 2026. Finish in Elite with two Elite meets plus another qualifying competition. See page 18 for exceptions.",
    "Avoir de 13 à 29 ans avant le 1er juillet 2026 et terminer la saison sur le circuit Élite. Il faut avoir participé à deux compétitions Élite et à une autre compétition admissible. Voir les exceptions à la page 18.",
    "2026 年 7 月 1 日前年龄为 13 至 29 岁，赛季结束时须在精英组。须参加两场精英组比赛及另一次符合要求的比赛。例外情况见第 18 页。",
  ],
  [
    "Ages 11–13 on the national calendar.",
    "De 11 à 13 ans selon le calendrier national.",
    "全国赛历列出的参赛年龄为 11 至 13 岁。",
  ],
  [
    "Ages 16+ on the national calendar.",
    "16 ans et plus selon le calendrier national.",
    "全国赛历列出的参赛年龄为 16 岁及以上。",
  ],
  [
    "Ages 14–18 on the national calendar.",
    "De 14 à 18 ans selon le calendrier national.",
    "全国赛历列出的参赛年龄为 14 至 18 岁。",
  ],
  [
    "Championships for ages 9–18 with a sanctioned time before registration closes. Separate half-day celebration for ages 6–8.",
    "Championnats pour les 9 à 18 ans ayant réalisé un temps en compétition sanctionnée avant la clôture des inscriptions. Une demi-journée de célébration distincte est prévue pour les 6 à 8 ans.",
    "锦标赛面向 9 至 18 岁选手，须在报名截止前取得经认可的比赛成绩。另为 6 至 8 岁选手安排半天的庆祝活动。",
  ],
  [
    "Québec affiliation required.",
    "Affiliation au Québec obligatoire.",
    "须在魁北克省注册为会员。",
  ],
]);

const qualifying = translations([
  [
    "Women — 45.50 for 400 m on a 100 m track or 54.90 for 500 m on a 111 m track. Men — 43.00 or 51.90 respectively. Official competition times from July 1, 2025 through registration close.",
    "Femmes — 45,50 au 400 m sur piste de 100 m ou 54,90 au 500 m sur piste de 111 m. Hommes — 43,00 ou 51,90, respectivement. Temps officiels réalisés en compétition du 1er juillet 2025 à la clôture des inscriptions.",
    "女子在 100 米赛道滑 400 米的标准为 45.50，或在 111 米赛道滑 500 米的标准为 54.90。男子相应标准为 43.00 或 51.90。采用 2025 年 7 月 1 日起至报名截止时的正式比赛成绩。",
  ],
  [
    "Ranked by 500 m + (1500 m ÷ 3). Electronic timing on a 111 m track at a sanctioned meet, August 1 – December 13, 2026.",
    "Classement selon la formule 500 m + (1500 m ÷ 3). Chronométrage électronique sur une piste de 111 m lors d’une compétition sanctionnée du 1er août au 13 décembre 2026.",
    "按 500 米成绩 +（1500 米成绩 ÷ 3）排名。成绩须在 2026 年 8 月 1 日至 12 月 13 日期间经认可的比赛中取得，采用 111 米赛道和电子计时。",
  ],
  [
    "400 m — 1:18.00 required, 1:08.00 recommended for ages 9–13 in the provincial bulletin. Elite — 500 m on 111 m ice — women 1:05.00, men 1:00.00. 400 m on 100 m ice — women 53.06, men 48.98.",
    "400 m — norme obligatoire de 1:18,00. Le bulletin provincial recommande 1:08,00 pour les 9 à 13 ans. Élite — 500 m sur piste de 111 m, femmes 1:05,00 et hommes 1:00,00. Au 400 m sur piste de 100 m, femmes 53,06 et hommes 48,98.",
    "400 米须达到 1:18.00。省级公告建议 9 至 13 岁选手达到 1:08.00。精英组在 111 米赛道滑 500 米，女子标准为 1:05.00，男子为 1:00.00。在 100 米赛道滑 400 米，女子标准为 53.06，男子为 48.98。",
  ],
  [
    "500 m on 111 m ice — women 1:05.00, men 1:00.00. 400 m on 100 m ice — women 53.06, men 48.98.",
    "500 m sur piste de 111 m — femmes 1:05,00 et hommes 1:00,00. Au 400 m sur piste de 100 m — femmes 53,06 et hommes 48,98.",
    "在 111 米赛道滑 500 米，女子标准为 1:05.00，男子为 1:00.00。在 100 米赛道滑 400 米，女子标准为 53.06，男子为 48.98。",
  ],
  [
    "No minimum time. For time-based entry, submit two sanctioned 500 m results from August 1, 2025 through December 13, 2026. Selection rules apply.",
    "Aucun temps minimal. Pour une inscription selon les temps, présenter deux résultats au 500 m obtenus en compétition sanctionnée du 1er août 2025 au 13 décembre 2026. Les règles de sélection s’appliquent.",
    "不设最低成绩要求。凭成绩报名须提交两次 500 米成绩，均须在 2025 年 8 月 1 日至 2026 年 12 月 13 日期间经认可的比赛中取得。适用选拔规则。",
  ],
  [
    "National ranking and selection criteria apply. Time-based entries use the two best sanctioned 500 m results from January 1, 2026 through January 3, 2027.",
    "Le classement national et les critères de sélection s’appliquent. Pour les inscriptions selon les temps, on retient les deux meilleurs résultats au 500 m obtenus en compétition sanctionnée du 1er janvier 2026 au 3 janvier 2027.",
    "适用全国排名和选拔标准。凭成绩报名时，取 2026 年 1 月 1 日至 2027 年 1 月 3 日期间在经认可的比赛中取得的两次最佳 500 米成绩。",
  ],
  [
    "Youth 400 m under 58.00 female or 56.00 male. ISU 13–29 — Women — 45.50 for 400 m on a 100 m track or 54.90 for 500 m on a 111 m track. Men — 43.00 or 51.90 respectively. Masters 500 m under 1:10.00.",
    "Jeunes — au 400 m, moins de 58,00 pour les filles ou de 56,00 pour les garçons. ISU 13 à 29 ans — femmes 45,50 au 400 m sur piste de 100 m ou 54,90 au 500 m sur piste de 111 m. Hommes — 43,00 ou 51,90, respectivement. Maîtres — moins de 1:10,00 au 500 m.",
    "少年组 400 米，女子须快于 58.00，男子须快于 56.00。ISU 13 至 29 岁组，女子在 100 米赛道滑 400 米的标准为 45.50，或在 111 米赛道滑 500 米的标准为 54.90。男子相应标准为 43.00 或 51.90。大师组 500 米须快于 1:10.00。",
  ],
  [
    "Combined 400 m + 800 m — female 2:33.00, male 2:31.50 at a recognized PVQ regional meet. Invited non-members without an 800 m may use 80% of the 1000 m time.",
    "Cumul 400 m + 800 m — filles 2:33, garçons 2:31,50 en compétition régionale reconnue par PVQ. Les athlètes invités non affiliés sans temps au 800 m peuvent utiliser 80 % de leur temps au 1000 m.",
    "在 PVQ 认可的地区赛中，400 米与 800 米合计用时标准为女子 2:33.00、男子 2:31.50。受邀的非会员选手如无 800 米成绩，可用 1000 米成绩的 80% 代替。",
  ],
  [
    "400 m — 1:18.00 required, 1:08.00 recommended for ages 9–13 in the provincial bulletin.",
    "400 m — norme obligatoire de 1:18,00. Le bulletin provincial recommande 1:08,00 pour les 9 à 13 ans.",
    "400 米须达到 1:18.00。省级公告建议 9 至 13 岁选手达到 1:08.00。",
  ],
  [
    "Visiting non-members must be under 2:00 for 500 m + (1500 m ÷ 3) in sanctioned competition. See §8 for the Québec training exception.",
    "Pour les athlètes de l’extérieur non affiliés, le total 500 m + (1500 m ÷ 3) doit être inférieur à 2:00 en compétition sanctionnée. Voir le § 8 pour l’exception liée à l’entraînement au Québec.",
    "来访的非会员选手在经认可的比赛中，500 米成绩 +（1500 米成绩 ÷ 3）须小于 2:00。在魁北克训练的例外规定见 §8。",
  ],
  [
    "Club 400 m under 58.00. Youth 400 m under 55.00 female or 52.00 male. Neo-Junior and Junior 500 m under 1:00.00 female or 58.00 male. Senior and Masters 500 m under 1:10.00.",
    "Club — moins de 58,00 au 400 m. Jeunes — au 400 m, moins de 55,00 pour les filles ou de 52,00 pour les garçons. Néo-juniors et juniors — au 500 m, moins de 1:00,00 pour les femmes ou de 58,00 pour les hommes. Seniors et maîtres — moins de 1:10,00 au 500 m.",
    "俱乐部组 400 米须快于 58.00。少年组 400 米，女子须快于 55.00，男子须快于 52.00。预备青年组和青年组 500 米，女子须快于 1:00.00，男子须快于 58.00。成年组和大师组 500 米须快于 1:10.00。",
  ],
  [
    "400 m safety standards at ages 11, 12 and 13 respectively — girls 53.3, 50.9, 49.4 and boys 50.4, 47.9, 47.4. Submit sanctioned times from August 1, 2026 through February 28, 2027.",
    "Normes de sécurité au 400 m pour les 11, 12 et 13 ans, dans cet ordre — filles 53,3, 50,9 et 49,4, garçons 50,4, 47,9 et 47,4. Présenter des temps réalisés en compétition sanctionnée du 1er août 2026 au 28 février 2027.",
    "按 11 岁、12 岁、13 岁的顺序，400 米安全达标成绩分别为女子 53.3、50.9、49.4，男子 50.4、47.9、47.4。须提交 2026 年 8 月 1 日至 2027 年 2 月 28 日期间在经认可的比赛中取得的成绩。",
  ],
  [
    "National ranking and selection criteria apply. Time-based entries use the two best sanctioned 500 m results from August 1, 2026 through February 28, 2027.",
    "Le classement national et les critères de sélection s’appliquent. Pour les inscriptions selon les temps, on retient les deux meilleurs résultats au 500 m obtenus en compétition sanctionnée du 1er août 2026 au 28 février 2027.",
    "适用全国排名和选拔标准。凭成绩报名时，取 2026 年 8 月 1 日至 2027 年 2 月 28 日期间在经认可的比赛中取得的两次最佳 500 米成绩。",
  ],
  [
    "Time submissions required, with no minimum. Two 500 m times from August 1, 2026 through March 7, 2027. Selection and prequalification rules apply.",
    "Temps obligatoires, sans minimum. Présenter deux temps au 500 m réalisés du 1er août 2026 au 7 mars 2027. Les règles de sélection et de préqualification s’appliquent.",
    "须提交成绩，不设最低成绩要求。提交 2026 年 8 月 1 日至 2027 年 3 月 7 日期间取得的两次 500 米成绩。适用选拔和预选资格规则。",
  ],
  [
    "Ages 9–10, 400 m under 58.00. Youth 400 m under 57.00 female or 52.00 male. Neo-Junior and Junior 500 m under 57.00 female or 54.00 male.",
    "9 à 10 ans — moins de 58,00 au 400 m. Jeunes — au 400 m, moins de 57,00 pour les filles ou de 52,00 pour les garçons. Néo-juniors et juniors — au 500 m, moins de 57,00 pour les femmes ou de 54,00 pour les hommes.",
    "9 至 10 岁组 400 米须快于 58.00。少年组 400 米，女子须快于 57.00，男子须快于 52.00。预备青年组和青年组 500 米，女子须快于 57.00，男子须快于 54.00。",
  ],
  [
    "Combined 400 m + 800 m — female 2:33.00, male 2:31.50 at a recognized PVQ regional meet.",
    "Cumul 400 m + 800 m — filles 2:33,00 et garçons 2:31,50 en compétition régionale reconnue par PVQ.",
    "在 PVQ 认可的地区赛中，400 米与 800 米合计用时标准为女子 2:33.00、男子 2:31.50。",
  ],
]);

const registrationMethod = translations([
  [
    "Register on IceReg. Invited alternates have until December 22 at 23:59. Late entries depend on space within 24 hours of closing.",
    "Inscription sur IceReg. Les substituts invités ont jusqu’au 22 décembre à 23:59 pour s’inscrire. Les inscriptions tardives sont possibles dans les 24 heures suivant la clôture, selon les places disponibles.",
    "通过 IceReg 报名。受邀替补选手的报名截止时间为 12 月 22 日 23:59。截止后 24 小时内能否补报视剩余名额而定。",
  ],
  [
    "Register through the home club registrar. The deadline is for club submissions.",
    "Passer par la personne responsable des inscriptions de son club. La date limite s’applique à l’envoi des inscriptions par les clubs.",
    "通过所属俱乐部的报名负责人办理。截止时间以俱乐部提交报名为准。",
  ],
  [
    "Use the skater registration on IceReg. Late entries depend on space.",
    "Utiliser le formulaire d’inscription des patineurs sur IceReg. Les inscriptions tardives dépendent des places disponibles.",
    "使用 IceReg 的滑冰选手报名入口。能否补报视剩余名额而定。",
  ],
  [
    "Use the athlete entry on IceReg.",
    "Utiliser le formulaire d’inscription des athlètes sur IceReg.",
    "使用 IceReg 的运动员报名入口。",
  ],
  [
    "Use the skater registration on IceReg. Late entries may be accepted for 24 hours if space permits.",
    "Utiliser le formulaire d’inscription des patineurs sur IceReg. S’il reste des places, les inscriptions tardives peuvent être acceptées pendant 24 heures.",
    "使用 IceReg 的滑冰选手报名入口。如有剩余名额，截止后 24 小时内可能接受补报。",
  ],
  [
    "Register through the home club registrar. Supply a 200 m seed time.",
    "Passer par la personne responsable des inscriptions de son club. Fournir un temps au 200 m pour la répartition des groupes.",
    "通过所属俱乐部的报名负责人办理，并提供 200 米成绩用于分组。",
  ],
  [
    "Electronic entry through the Olympic Oval. The competitor steward confirms entries. Late entry depends on availability.",
    "Inscription en ligne auprès de l’Olympic Oval. Le responsable des compétiteurs (Competitor Steward) confirme les inscriptions. Les inscriptions tardives dépendent des places disponibles.",
    "通过 Olympic Oval 在线报名，由参赛管理人员（Competitor Steward）确认报名。能否补报视剩余名额而定。",
  ],
  [
    "Qualified skaters register and pay by the deadline. Replacements register on the wait list.",
    "Les athlètes qualifiés doivent s’inscrire et payer au plus tard à la date limite. Les remplaçants s’inscrivent sur la liste d’attente.",
    "获得资格的选手须在截止时间前完成报名和缴费。替补选手须登记候补名单。",
  ],
  [
    "Use the skater registration on IceReg.",
    "Utiliser le formulaire d’inscription des patineurs sur IceReg.",
    "使用 IceReg 的滑冰选手报名入口。",
  ],
  [
    "Use the skater registration on IceReg. Out-of-region and visiting skaters use the wait list. Late entries depend on space within 24 hours.",
    "Utiliser le formulaire d’inscription des patineurs sur IceReg. Les athlètes hors région et les visiteurs passent par la liste d’attente. Les inscriptions tardives sont possibles dans les 24 heures, selon les places disponibles.",
    "使用 IceReg 的滑冰选手报名入口。其他赛区选手和来访选手须登记候补名单。24 小时内能否补报视剩余名额而定。",
  ],
  [
    "Skater or club coordinator submits a 200 m seed time using the form in the announcement. Google sign-in required.",
    "L’athlète ou le coordonnateur du club utilise le formulaire de l’avis de compétition pour transmettre un temps au 200 m servant à former les groupes. Connexion à un compte Google requise.",
    "选手或俱乐部协调员须通过竞赛公告中的表格提交 200 米成绩，用于分组。须登录 Google 账号。",
  ],
  [
    "Invitation only. Use the skater registration on IceReg.",
    "Sur invitation seulement. Utiliser le formulaire d’inscription des patineurs sur IceReg.",
    "仅限受邀选手。使用 IceReg 的滑冰选手报名入口。",
  ],
  [
    "Register through the home club registrar. Supply 200 m and 400 m seed times.",
    "Passer par la personne responsable des inscriptions de son club. Fournir des temps au 200 m et au 400 m pour la répartition des groupes.",
    "通过所属俱乐部的报名负责人办理，并提供 200 米和 400 米成绩用于分组。",
  ],
  [
    "Use the skater registration on IceReg. The price rises after February 10.",
    "Utiliser le formulaire d’inscription des patineurs sur IceReg. Les frais augmentent après le 10 février.",
    "使用 IceReg 的滑冰选手报名入口。2 月 10 日后报名费上调。",
  ],
]);

const level = translations([
  ["International", "International", "国际级"],
  ["Provincial trials", "Sélections provinciales", "省选拔赛"],
  ["Regional", "Régional", "地区级"],
  ["Open", "Omnium", "公开赛"],
  ["Interclub", "Interclub", "俱乐部间比赛"],
  ["Elite", "Élite", "精英级"],
  ["College and university", "Collégial-universitaire", "大专及大学组"],
  ["National", "National", "全国级"],
  ["Western Elite Circuit", "Circuit élite de l’Ouest", "西部精英巡回赛"],
  ["Interregional", "Interrégional", "跨地区"],
  ["Provincial", "Provincial", "省级"],
  ["Series Race", "Épreuve de la série", "系列赛分站"],
  ["Atlantic Championships", "Championnats de l’Atlantique", "大西洋地区锦标赛"],
  ["Territorial", "Territorial", "领地级"],
  ["Circuit Race", "Épreuve du circuit", "巡回赛分站"],
]);

const divisions = translations([
  ["Québec 14+", "Québec 14 ans et plus", "魁北克省 14 岁及以上"],
  ["Invited 13+", "Sur invitation dès 13 ans", "受邀选手 13 岁及以上"],
  ["International guests", "Athlètes invités de l’étranger", "国际受邀选手"],
  ["C1+ · one ability group", "C1+ · un seul groupe de niveau", "C1+ · 同一水平组"],
  ["Older novices", "Débutants plus âgés", "年龄较大的初学者"],
  ["9–13 · 100 m track", "9 à 13 ans · piste de 100 m", "9 至 13 岁 · 100 米赛道"],
  ["13–29 · 111 m track", "13 à 29 ans · piste de 111 m", "13 至 29 岁 · 111 米赛道"],
  ["Masters 30+", "Maîtres 30 ans et plus", "大师组 30 岁及以上"],
  ["Masters", "Maîtres", "大师组"],
  ["Youth 11–12", "Jeunes 11 à 12 ans", "少年组 11 至 12 岁"],
  ["ISU 13–29", "ISU 13–29", "ISU 13 至 29 岁"],
  ["All skaters", "Tous les athlètes", "所有选手"],
  ["Special Olympics", "Olympiques spéciaux", "特奥组"],
  ["All ages", "Tous les âges", "所有年龄组"],
  ["Club 9–10", "Club 9 à 10 ans", "俱乐部组 9 至 10 岁"],
  ["Youth", "Jeunes", "少年组"],
  ["Neo-Junior / Junior", "Néo-juniors / Juniors", "预备青年组 / 青年组"],
  ["Senior / Masters", "Seniors / Maîtres", "成年组 / 大师组"],
  ["Club 6–8", "Club 6 à 8 ans", "俱乐部组 6 至 8 岁"],
  ["Youth 11–13", "Jeunes 11 à 13 ans", "少年组 11 至 13 岁"],
  ["Neo-Junior 14–15", "Néo-juniors 14 à 15 ans", "预备青年组 14 至 15 岁"],
  ["Junior 16–18", "Juniors 16 à 18 ans", "青年组 16 至 18 岁"],
  ["Interrégional · 10–12", "Interrégional · 10–12", "跨地区 · 10 至 12 岁"],
]);

const schedule = translations([
  ["500 m semifinals and finals, then 1500 m final", "Demi-finales et finales du 500 m, puis finale du 1500 m", "500 米半决赛和决赛，随后进行 1500 米决赛"],
  ["1500 m and 500 m · session until 21:00", "1500 m et 500 m · séance jusqu’à 21:00", "1500 米和 500 米 · 本场至 21:00"],
  ["1000 m and 1500 m", "1000 m et 1500 m", "1000 米和 1500 米"],
  ["500 m and 1000 m", "500 m et 1000 m", "500 米和 1000 米"],
  ["Meet window until 12:45", "Compétition jusqu’à 12:45", "比赛时段至 12:45"],
  ["Meet window until 17:00", "Compétition jusqu’à 17:00", "比赛时段至 17:00"],
  ["Meet window until 16:00", "Compétition jusqu’à 16:00", "比赛时段至 16:00"],
  ["1000 m final seeded on 500 m, then 500 m semifinals and finals", "Finale du 1000 m avec répartition selon les résultats du 500 m, puis demi-finales et finales du 500 m", "1000 米决赛按 500 米成绩编排，随后进行 500 米半决赛和决赛"],
  ["1000 m · first preliminary race", "1000 m · première course préliminaire", "1000 米 · 首场预赛"],
  ["500 m · first preliminary race", "500 m · première course préliminaire", "500 米 · 首场预赛"],
  ["1500 m · first preliminary race", "1500 m · première course préliminaire", "1500 米 · 首场预赛"],
  ["Optional training until 19:00", "Entraînement facultatif jusqu’à 19:00", "自愿参加训练，至 19:00"],
  ["Opening rounds and finals for ISU, Masters and youth", "Premiers tours et finales des catégories ISU, maîtres et jeunes", "ISU 组、大师组和少年组的首轮比赛及决赛"],
  ["Finals and superfinals", "Finales et superfinales", "决赛和超级决赛"],
  ["Racing until 11:00 without on-ice warm-up", "Courses jusqu’à 11:00, sans échauffement sur glace", "比赛至 11:00，不安排冰上热身"],
  ["Meet window until 14:00", "Compétition jusqu’à 14:00", "比赛时段至 14:00"],
  ["Short track competition", "Compétition de courte piste", "短道速滑比赛"],
  ["Racing through the afternoon", "Courses tout au long de l’après-midi", "整个下午均有比赛"],
  ["Camp and 18-lap mixed relay", "Camp et relais mixte de 18 tours", "训练营及 18 圈混合接力赛"],
  ["1200 m qualifier, 1500 m final and 400 m races", "Qualification du 1200 m, finale du 1500 m et courses de 400 m", "1200 米资格赛、1500 米决赛和 400 米比赛"],
  ["2000 m relays, 800 m and 1000 m superfinal", "Relais de 2000 m, 800 m et superfinale du 1000 m", "2000 米接力赛、800 米比赛及 1000 米超级决赛"],
  ["1500 m and 500 m", "1500 m et 500 m", "1500 米和 500 米"],
]);

const fields = new Map(Object.entries({ purpose, eligibility, qualifying, registrationMethod, level }));

function translated(table, source, language) {
  if (typeof source !== 'string') return '';
  if (language !== 'fr' && language !== 'zh') return source;
  return table?.get(source)?.[language] ?? source;
}

export function localizedField(meet, key, language) {
  const source = meet?.[key];
  // Only the original Nagano notices supply this extra relay detail.
  // The English age rule alone must never imply a relay at another meet.
  if (language === 'fr' && key === 'eligibility' && source === 'For skaters aged 13–19.' &&
      meet.translations?.fr?.eligibility === 'Circuit provincial pour les 13 à 19 ans. Un relais par équipes.') {
    return meet.translations.fr.eligibility;
  }
  return translated(fields.get(key), source, language);
}

export function localizedLine(value, language) {
  const table = level.has(value) ? level : divisions.has(value) ? divisions : schedule;
  return translated(table, value, language);
}
