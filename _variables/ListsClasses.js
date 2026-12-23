// No longer used, but kept for legacy sources that use it
var FightingStyles = {
	archery: {
		name: "Archery Fighting Style",
		description: desc("+2 bonus to attack rolls I make with ranged weapons"),
		calcChanges: {
			atkCalc: [
				function (fields, v, output) {
					if (v.isRangedWeapon && !v.isNaturalWeapon && !v.isDC) output.extraHit += 2;
				},
				"My ranged weapons get a +2 bonus on the To Hit.",
			],
		},
	},
	defense: {
		name: "Defense Fighting Style",
		description: desc("+1 bonus to AC when I'm wearing armor"),
		extraAC: {
			name: "Defense Fighting Style", // necessary for features referring to fighting style properties directly
			mod: 1,
			text: "I gain a +1 bonus to AC while wearing armor.",
			stopeval: function (v) { return !v.wearingArmor; },
		},
	},
	dueling: {
		name: "Dueling Fighting Style",
		description: desc("+2 to damage rolls when wielding a melee weapon in one hand and no other weapons"),
		calcChanges: {
			atkCalc: [
				function (fields, v, output) {
					for (var i = 1; i <= FieldNumbers.actions; i++) {
						if (/off.hand.attack/i.test(What("Bonus Action " + i))) return;
					};
					if (v.isMeleeWeapon && !v.isNaturalWeapon && !/((^|[^+-]\b)2|\btwo).?hand(ed)?s?\b/i.test(fields.Description)) output.extraDmg += 2;
				},
				"When I'm wielding a melee weapon in one hand and no weapon in my other hand, I do +2 damage with that melee weapon. This condition will always be false if the bonus action 'Off-hand Attack' exists.",
			],
		},
	},
	great_weapon: {
		name: "Great Weapon Fighting Style",
		description: desc("Reroll 1 or 2 on damage if wielding two-handed/versatile melee weapon in both hands"),
		calcChanges: {
			atkAdd: [
				function (fields, v) {
					if (v.isMeleeWeapon && /\bversatile\b|((^|[^+-]\b)2|\btwo).?hand(ed)?s?\b/i.test(fields.Description)) {
						fields.Description += (fields.Description ? "; " : "") + "Re-roll 1 or 2 on damage die" + (/versatile/i.test(fields.Description) ? " when two-handed" : "");
					}
				},
				"While wielding a two-handed or versatile melee weapon in two hands, I can re-roll a 1 or 2 on any damage die once.",
			],
		},
	},
	protection: {
		name: "Protection Fighting Style",
		description: desc([
			"As a reaction, I can give Disadv on an attack made vs someone within 5 ft of me",
			"I need to be wielding a shield and be able to see the attacker to do this",
		]),
		action: [["reaction", ""]],
	},
	two_weapon: {
		name: "Two-Weapon Fighting Style",
		description: desc("I can add my ability modifier to the damage of my off-hand attacks"),
		calcChanges: {
			atkCalc: [
				function (fields, v, output) {
					if (v.isOffHand) output.modToDmg = true;
				},
				'When engaging in two-weapon fighting, I can add my ability modifier to the damage of my off-hand attacks. If a melee weapon includes "off-hand" or "secondary" in its name or description, it is considered an off-hand attack.',
			],
		},
	},
};

var GenericClassFeatures = {
	// Cleric: Potent Spellcasting kept here because legacy sources might still refer to it here
	"potent spellcasting": {
		name: "Potent Spellcasting",
		description: desc("I add my Wisdom modifier to the damage I deal with my Cleric cantrips."),
		calcChanges: {
			atkCalc: [
				function (fields, v, output) {
					if (v.thisWeapon[3] && /\bcleric\b/.test(v.thisWeapon[4]) && SpellsList[v.thisWeapon[3]].level === 0 && /\d/.test(fields.Damage_Die)) {
						output.extraDmg += Number(What("Wis Mod"));
					};
				},
				"My cleric cantrips get my Wisdom modifier added to their damage.",
			],
			spellAdd: [
				function (spellKey, spellObj, spName) {
					var wisMod = Number(What("Wis Mod"));
					if (spellObj.psionic || spellObj.level !== 0 || spName.indexOf("cleric") == -1 || wisMod <= 0) return;
					return genericSpellDmgEdit(spellKey, spellObj, "\\w+\\.?", wisMod);
				},
				"My cleric cantrips get my Wisdom modifier added to their damage.",
			],
		},
	},
	// Warlock: Eldritch Invocations that alter how cantrips function
	"agonizing blast": {
		name: "Agonizing Blast",
		source: [["SRD24", 72], ["PHB24", 155]],
		calcChanges: {
			atkCalc: [
				function (fields, v, output) {
					// Stop if not a recognized spell, Charisma modifier is 0 or less, or no matching agonizing blast selected for this cantrip
					var spellKey = v.thisWeapon[3];
					var chaMod = Number(What("Cha Mod"));
					if (!spellKey || chaMod <= 0 || !getActiveInvocations("agonizing blast", { cantrip: spellKey })) return;

					output.extraDmg += chaMod;
				},
				"When I hit a creature with a warlock cantrips for which I have selected the Agonizing Blast Eldritch Invocation, I can add my Charisma modifier to the spell's damage rolls.",
			],
			spellAdd: [
				function (spellKey, spellObj, spName) {
					// Stop if Charisma modifier is 0 or less or no matching agonizing blast selected for this cantrip
					var chaMod = Number(What("Cha Mod"));
					if (chaMod <= 0 || !getActiveInvocations("agonizing blast", { cantrip: spellKey })) return;

					genericSpellDmgEdit(spellKey, spellObj, "\\w+\\.?", chaMod, false, true);
				},
				"When I hit a creature with a warlock cantrips for which I have selected the Agonizing Blast Eldritch Invocation, I can add my Charisma modifier to the spell's damage rolls.",
			],
		},
	},
	"eldritch spear": {
		name: "Eldritch Spear",
		source: [["SRD24", 73], ["PHB24", 155]],
		calcChanges: {
			atkAdd: [
				function (fields, v) {
					// Stop if not a recognized spell, no warlock levels present, or no matching eldritch spear selected for this cantrip
					var spellKey = v.thisWeapon[3];
					if (!spellKey || !classes.known.warlock || !getActiveInvocations("eldritch spear", { cantrip: spellKey })) return;

					var name = "eldritch spear";
					var addition = "+" + (classes.known.warlock.level * 30);
					var useRange = v.rangeObject ? v.rangeObject : fields.Range;
					var stopFunction = function (sRange, nRangeFT) { return nRangeFT < 10; };
					v.rangeObject = amendRangeObject(useRange, name, addition, stopFunction);
					// Only apply if something changed
					if (v.rangeObject && v.rangeObject.result !== fields.Range) {
						fields.Range = v.rangeObject.result;
					}
				},
				"My warlock cantrips for which I have selected the Eldritch Spear Eldritch Invocation gain +30 ft range per Warlock level.",
				700,
			],
			spellAdd: [
				function (spellKey, spellObj, spName) {
					// Stop if no warlock levels present or no matching eldritch spear selected for this cantrip
					if (!classes.known.warlock || !getActiveInvocations("eldritch spear", { cantrip: spellKey })) return;

					var name = "eldritch spear";
					var addition = "+" + (classes.known.warlock.level * 30);
					var useRange = spellObj.rangeObject ? spellObj.rangeObject : spellObj.range;
					var stopFunction = function (sRange, nRangeFT) { return nRangeFT < 10; };
					spellObj.rangeObject = amendRangeObject(useRange, name, addition, stopFunction);
					// Only apply if something changed
					if (spellObj.rangeObject && spellObj.rangeObject.result !== spellObj.range) {
						spellObj.range = spellObj.rangeObject.result;
						return true;
					}
				},
				"My warlock cantrips for which I have selected the Eldritch Spear Eldritch Invocation gain +30 ft range per Warlock level.",
				700,
			],
		},
	},
	"repelling blast": {
		name: "Repelling Blast",
		source: [["SRD24", 74], ["PHB24", 157]],
		calcChanges: {
			atkAdd: [
				function (fields, v) {
					// Stop if not a recognized spell, requires a save, or no matching repelling blast selected for this cantrip
					var spellKey = v.thisWeapon[3];
					if (!spellKey || v.isDC || !getActiveInvocations("repelling blast", { cantrip: spellKey })) return;

					fields.Description += (fields.Description ? "; " : "") + "\u2264Large push 10 ft";
				},
				"When I hit a Large or smaller creature with a warlock cantrips for which I have selected the Repelling Blast Eldritch Invocation, I can push it 10 ft straight away from me.",
			],
			spellAdd: [
				function (spellKey, spellObj, spName) {
					// Stop if no matching repelling blast selected for this cantrip
					if (!getActiveInvocations("repelling blast", { cantrip: spellKey })) return;

					// Only amend the spell short description if using the special cantrip die description, otherwise it'll never fit
					if (CurrentCasters.amendSpDescr && spellObj.descriptionCantripDie && spName) {
						// Do the default short description replacements to save space
						var newDescr = spellObj.genericSpellDmgEdit ? spellObj.description : getSpellShortDescription(spellObj.description, spellObj);
						if (/pull\D+(10 ?ft|3 ?m)\b/i.test(newDescr)) {
							// Thorn Whip
							newDescr = newDescr.replace(/(pull)/i, "$1/push").replace(" closer", "");
						} else {
							var distance = What("Unit System") === "metric" ? ConvertToMetric("10ft", 0.5) : "10ft";
							newDescr = newDescr.replace(/(\d)[ -](ft|m)/g, "$1$2")
								.replace(", but can be", ", can be") // Eldritch Blast
								.replace("Act end with", "Act end: ") // Produce Flame
								.replace("\x26 not Invisible", ", no Invis.") // Starry Wisp
								.replace(/(p)roficient/g, "$1rof.") // True Strike
								.replace("dmg \x26", "dmg \x26 push " + distance + " \x26");
							if (newDescr.indexOf("dmg \x26 push " + distance) === -1) {
								newDescr = newDescr.replace("dmg", "dmg, push " + distance);
							}
						}
						if (spellObj.description != newDescr) {
							spellObj.description = newDescr;
							return true;
						}
					}
				},
				"When I hit a Large or smaller creature with a warlock cantrips for which I have selected the Repelling Blast Eldritch Invocation, I can push it 10 ft straight away from me.",
			],
		},
	},
	"paladin's oath": {
		toNotesPage: { // Important, don't make this into an array!
			name: "Breaking Your Oath",
			source: [["SRD24", 54], ["PHB24", 111]],
			origin: "",
			note: [
				"A Paladin tries to hold to the highest standards of conduct, but even the most dedicated are fallible. Sometimes a Paladin transgresses their oath.",
				"A Paladin who has broken a vow typically seeks absolution, spending an all-night vigil as a sign of penitence or undertaking a fast. After a rite of forgiveness, the Paladin starts fresh.",
			],
			amendTo: "Tenets of the Oath",
		},
	},
};

var Base_ClassList = {
	"barbarian": {
		regExpSearch: /^((?=.*(marauder|barbarian|viking|(norse|tribes?|clans?)(wo)?m(a|e)n))|((?=.*warrior)(?=.*(feral|tribal))))(?!.*(monk|fighter|paladin|ranger)).*$/i,
		name: "Barbarian",
		source: [["SRD24", 28], ["PHB24", 51]],
		primaryAbility: "Strength",
		prereqs: "Strength 13",
		improvements: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5],
		die: 12,
		saves: ["Str", "Con"],
		skillstxt: {
			primary: "Choose 2: Animal Handling, Athletics, Intimidation, Nature, Perception, or Survival.",
		},
		armorProfs: {
			primary: [true,  true,  false, true],
			secondary: [false, false, false, true],
		},
		weaponProfs: {
			primary: [true,  true],
			secondary: [false, true],
		},
		startingEquipment: [{
			gold: 15,
			pack: "explorer",
			equipright: [
				["Greataxe", "", 7],
				["Handaxes", 4, 2],
			],
			equip1stPage: {
				weapons: ["Greataxe", "Handaxe"],
				ammo: [["Handaxes", 4]],
			},
		}, {
			gold: 75,
		}],
		subclasses: ["Barbarian Subclass", ["barbarian-berserker"]],
		subclassGainedLevel: 3,
		attacks: [1, 1, 1, 1, 2],
		features: {
			"rage": { // includes the effects of Persistent Rage and Instinctive Pounce
				name: "Rage",
				source: [["SRD24", 28], ["PHB24", 51]],
				minlevel: 1,
				description: levels.map(function (n) {
					var arr = [
						"As a Bonus Action if I'm not wearing Heavy armor, I can enter a Rage to gain the following.",
						" \u2022 Resistance to Bludgeoning, Piercing, and Slashing damage.",
						" \u2022 Bonus damage to my weapon and Unarmed Strike attacks that use Strength.",
						" \u2022 Advantage on Strength checks and saves, but can't maintain Concentration.",
					];
					if (n >= 7) {
						arr[0] = "As a Bonus Action, I can enter a Rage and move my Speed. I gain the following in Rage.";
					}
					if (n < 15) {
						arr = arr.concat([
							"Rage lasts until the end of my next turn, I don Heavy armor, or I become Incapacitated.",
							"On my turn I can extend its duration for another round by attacking an enemy, forcing an enemy to save, or by using a Bonus Action. I can maintain a Rage for up to 10 minutes.",
						]);
					} else {
						arr.push("Rage lasts for 10 minutes or until I end it, I don Heavy armor, or I fall Unconscious.");
					}
					return desc(arr);
				}),
				additional: levels.map(function (n) {
					return "+" + (n < 9 ? 2 : n < 16 ? 3 : 4) + " damage, regain 1/SR";
				}),
				usages: levels.map(function (n) {
					return n < 3 ? 2 : n < 6 ? 3 : n < 12 ? 4 : n < 17 ? 5 : 6;
				}),
				recovery: "Long Rest",
				action: [["bonus action", " (start/extend)"]],
				dmgres: [
					["Bludgeoning", "Bludgeon. (in Rage)"],
					["Piercing",    "Piercing (in Rage)"],
					["Slashing",    "Slashing (in Rage)"],
				],
				savetxt: { text: ["**Adv on** Str saves in Rage"] },
				calcChanges: {
					atkCalc: [
						function (fields, v, output) {
							var lvl = classes.known.barbarian ? classes.known.barbarian.level : false;
							if (lvl && (v.isWeapon || v.baseWeaponName === "unarmed strike") && fields.Mod === 1 && /\b(rage|frenzy)\b/i.test(v.WeaponTextName)) {
								output.extraDmg += lvl < 9 ? 2 : lvl < 16 ? 3 : 4;
							}
						},
						"Add the text \"Rage\" or \"Frenzy\" to the name of a weapon that uses Strength to have the Rage's bonus damage added to it.",
					],
				},
			},
			"unarmored defense": {
				name: "Unarmored Defense",
				source: [["SRD24", 29], ["PHB24", 51]],
				minlevel: 1,
				description: levels.map(function (n) {
					return n < 14 ? desc("If not wearing armor, my AC is 10 + Dexterity modifier + Constitution modifier + Shield.") : " [AC 10 + Dex mod + Con mod + Shield]";
				}),
				armorOptions: [{
					regExpSearch: /justToAddToDropDownAndAffectWildShape/,
					name: "Unarmored Defense (Con)",
					source: [["SRD24", 29], ["PHB24", 51]],
					ac: "10+Con",
					affectsWildShape: true,
					selectNow: true,
				}],
			},
			"weapon mastery": {
				name: "Weapon Mastery",
				source: [["SRD24", 29], ["PHB24", 52]],
				minlevel: 1,
				description: levels.map(function (n) {
					var text = [
						"I gain mastery with a number of Simple/Martial weapons. Whenever I finish a Long Rest,",
						'I can change one of these choices. Use the "Choose Feature" button above to select them.',
					];
					if (n >= 18) text = "Whenever I finish a Long Rest, I can change one weapon mastery choice.";
					return desc(text);
				}),
				additional: levels.map(function (n) {
					return (n < 4 ? 2 : n < 10 ? 3 : 4) + " Weapon Masteries";
				}),
				extraTimes: levels.map(function (n) { return n < 4 ? 2 : n < 10 ? 3 : 4 }),
				extraname: "Weapon Mastery",
				choicesWeaponMasteries: true,
			},
			"danger sense": {
				name: "Danger Sense",
				source: [["SRD24", 29], ["PHB24", 52]],
				minlevel: 2,
				description: levels.map(function (n) {
					return n < 14 ? desc("I have Advantage on Dexterity saving throws unless I have the Incapacitated condition.") : " [Adv on Dex saves if not Incapacitated]";
				}),
				savetxt: { text: ["**Adv on** Dex saves"] },
				advantages: [["Dexterity", true]],
			},
			"reckless attack": {
				name: "Reckless Attack",
				source: [["SRD24", 29], ["PHB24", 52]],
				minlevel: 2,
				description: desc("As I roll my first attack on my turn, I can decide to attack recklessly. This gives me Adv on attacks using Strength until my next turn starts, but then attacks against me also gain Adv."),
			},
			"subclassfeature3": {
				name: "Barbarian Subclass",
				source: [["SRD24", 29], ["PHB24", 52]],
				minlevel: 3,
				description: desc('Choose a Barbarian Subclass using the "Class" button/bookmark or type its name into the "Class" field.'),
			},
			"primal knowledge": function () {
				var a = {
					name: "Primal Knowledge",
					source: [["SRD24", 29], ["PHB24", 52]],
					minlevel: 3,
					description: ' #[Select option with "Choose Feature"]#' + desc("+1 Barbarian skill proficiency. While Raging, I can use Str for my Acrobatics, Intimidation, Perception, Stealth, and Survival checks even if they normally use a different ability."),
					choices: ["Animal Handling", "Athletics", "Intimidation", "Nature", "Perception", "Survival"],
				};
				for (var i = 0; i < a.choices.length; i++) {
					var skill = a.choices[i];
					var attr = skill.toLowerCase();
					var proficiency = attr === "animal handling" && !typePF ? " prof." : " proficiency.";
					a[attr] = {
						name: "Primal Knowledge: " + skill,
						description: desc("While Raging, I can use Strength for my Acrobatics, Intimidation, Perception, Stealth, and Survival checks even if they normally use a different ability. I gain " + skill + proficiency),
						skills: [skill],
						prereqeval: function (v) {
							return v.skillProfsLC.indexOf(v.choice) === -1 ? true : "markButDisable";
						},
					};
				}
				return a;
			}(),
			"fast movement": {
				name: "Fast Movement",
				source: [["SRD24", 29], ["PHB24", 53]],
				minlevel: 5,
				description: levels.map(function (n) {
					return n < 14 ? desc("My speed increases by 10 ft while I'm not wearing Heavy armor.") : " [+10 ft speed if not wearing Heavy Armor]";
				}),
				speed: { allModes: "+10" },
			},
			"feral instinct": {
				name: "Feral Instinct",
				source: [["SRD24", 29], ["PHB24", 53]],
				minlevel: 7,
				description: levels.map(function (n) {
					return n < 14 ? desc("I have Advantage on Initiative rolls because my instincts are so honed.") : " [Adv on Initiative]";
				}),
				advantages: [["Initiative", true]],
			},
			"instinctive pounce": {
				name: "Instinctive Pounce",
				source: [["SRD24", 29], ["PHB24", 53]],
				minlevel: 7,
				description: levels.map(function (n) {
					return n < 14 ? desc("As part of the Bonus Action I take to enter my Rage, I can move up to half my Speed.") : n < 18 ? " [improves Rage: move half Speed at start]" : undefined;
				}),
			},
			"brutal strike": { // includes the level 13 and 17 Improved Brutal Strike features
				name: "Brutal Strike",
				source: [["SRD24", 29], ["PHB24", 53]],
				minlevel: 9,
				description: levels.map(function (n) {
					var dice = n < 17 ? 1 : 2;
					var effects =  n < 17 ? "1 effect" : "2 effects";
					return desc("If I use Reckless Attack, I can forgo any Adv on one Strength-based attack on my turn that doesn't have Disadv so that on a hit it does +" + dice + "d10 damage and " + effects + " (see 3rd page).");
				}),
				additional: levels.map(function (n) {
					return n < 17 ? "+1d10 damage, 1 effect" : "+2d10 damage, 2 effects";
				}),
				"forceful blow": {
					name: "Forceful Blow",
					extraname: "Brutal Strike Effect, Barbarian 9",
					source: [["SRD24", 29], ["PHB24", 53]],
					description: desc("The target is pushed 15 ft straight away from me. I can then move half my Speed straight toward the target without provoking Opportunity Attacks."),
				},
				"hamstring blow": {
					name: "Hamstring Blow",
					extraname: "Brutal Strike Effect, Barbarian 9",
					source: [["SRD24", 30], ["PHB24", 53]],
					description: desc("The target has -15 ft Speed until the start of my next turn. A target can only be affected by the most recent Hamstring Blow, they're not cumulative."),
				},
				"staggering blow": {
					name: "Staggering Blow",
					extraname: "Brutal Strike Effect, Barbarian 13",
					source: [["SRD24", 30], ["PHB24", 53]],
					description: desc("The target has Disadvantage on their next saving throw, and it can't make Opportunity Attacks until the start of my next turn."),
				},
				"sundering blow": {
					name: "Sundering Blow",
					extraname: "Brutal Strike Effect, Barbarian 13",
					source: [["SRD24", 30], ["PHB24", 53]],
					description: desc("+5 bonus on the next attack roll made by another creature against the target before the start of my next turn. An attack can gain this bonus only once."),
				},
				autoSelectExtrachoices: [{
					extrachoice: "forceful blow",
				}, {
					extrachoice: "hamstring blow",
				}, {
					extrachoice: "staggering blow",
					minlevel: 13,
				}, {
					extrachoice: "sundering blow",
					minlevel: 13,
				}],
			},
			"relentless rage": {
				name: "Relentless Rage",
				source: [["SRD24", 30], ["PHB24", 53]],
				minlevel: 11,
				description: desc("While Raging, if I drop to 0 HP and don't die, I can make a DC 10 Con save to instead have twice my Barbarian level HP. Each attempt adds +5 DC. DC resets to 10 after a Short Rest."),
				additional: levels.map(function (n) {
					return (n * 2) + " HP";
				}),
				usages: "DC 10 +5/try per ",
				recovery: "Short Rest",
				usagescalc: "var FieldNmbr = parseFloat(event.target.name.slice(-2)); var usages = Number(What('Limited Feature Used ' + FieldNmbr)); var DCval = Number(usages * 5 + 10); event.value = usages === '' || isNaN(usages) || isNaN(DCval) ? 'DC\u2003\u2003' : 'DC ' + DCval;",
			},
			"persistent rage": {
				name: "Persistent Rage",
				source: [["SRD24", 30], ["PHB24", 53]],
				minlevel: 15,
				description: levels.map(function (n) {
					var text = [
						"Once per long rest when I roll initiative, I can regain all my expended uses of Rage.",
						"My Rage now only ends early if I choose to end it, fall Unconscious, or don Heavy armor.",
					];
					if (n >= 20) text = "At Initiative roll, I can regain all Rage uses. " + (typePF ? "Rage" : "It") + " doesn't end if Incapacitated or next turn ends.";
					return desc(text);
				}),
				additional: "regain Rage uses",
				usages: 1,
				recovery: "Long Rest",
			},
			"indomitable might": {
				name: "Indomitable Might",
				source: [["SRD24", 30], ["PHB24", 53]],
				minlevel: 18,
				description: desc("If a Strength check or save is lower than my Strength score, I can use the score instead."),
			},
			"primal champion": {
				name: "Primal Champion",
				source: [["SRD24", 30], ["PHB24", 53]],
				minlevel: 20,
				description: " [+4 Str and Con, up to 25]",
				scores: [4, 0, 4, 0, 0, 0],
				scoresMaxLimited: [25, 0, 25, 0, 0, 0],
			},
		},
	},

	"bard": {
		regExpSearch: /(bard|minstrel|troubadour|jongleur)/i,
		name: "Bard",
		source: [["SRD24", 31], ["PHB24", 59]],
		primaryAbility: "Charisma",
		abilitySave: 6,
		prereqs: "Charisma 13",
		improvements: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5],
		die: 8,
		saves: ["Dex", "Cha"],
		skillstxt: {
			primary: "Choose any 3 skills.",
			secondary: "Choose any 1 skill.",
		},
		toolProfs: {
			primary: [["A Musical Instrument", 3]],
			secondary: [["A Musical Instrument", 1]],
		},
		armorProfs: {
			primary: [true, false, false, false],
			secondary: [true, false, false, false],
		},
		weaponProfs: {
			primary: [true, false],
		},
		startingEquipment: [{
			gold: 19,
			pack: "entertainer",
			equipright: [
				["Leather armor", "", 10],
				["Dagger", 2, 1],
				["Musical Instrument of my choice", "", ""],
			],
			equip1stPage: {
				armor: "Leather",
				weapons: ["Dagger", "Dagger (off-hand)"],
			},
		}, {
			gold: 90,
		}],
		subclasses: ["Bard Subclass", ["bard-lore"]],
		subclassGainedLevel: 3,
		spellcastingFactor: 1,
		spellcastingKnown: {
			cantrips: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
			spells: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
		},
		features: {
			"bardic inspiration": {
				name: "Bardic Inspiration",
				source: [["SRD24", 31], ["PHB24", 59]],
				minlevel: 1,
				description: desc("As a Bonus Action, I can give a Bardic Inspiration Die (BID) to another creature within 60 ft that can see or hear me. It can't have more than one. Once within the next hour when it fails a D20 Test, the creature can add its BID to the result, potentially causing it to succeed."),
				additional: levels.map(function (n) {
					return "d" + (n < 5 ? 6 : n < 10 ? 8 : n < 15 ? 10 : 12);
				}),
				usages: (typePF ? "Cha" : "Charisma") + " mod per ",
				usagescalc: "event.value = Math.max(1, What('Cha Mod'));",
				recovery: levels.map(function (n) {
					return n < 5 ? "Long Rest" : "Short Rest"; // Font of Inspiration
				}),
				altResource: levels.map(function (n) {
					return n < 5 ? "" : "SS 1+"; // Font of Inspiration
				}),
				action: [["bonus action", ""]],
			},
			"spellcasting": {
				name: "Spellcasting",
				source: [["SRD24", 31], ["PHB24", 59]],
				minlevel: 1,
				description: desc("I can cast Bard cantrips/spells I know, using Cha as my spellcasting ability. I can use Musical Instruments as Spellcasting Focus for them. I can swap 1 cantrip \x26 spell when I gain a level."),
				additional: levels.map(function (n, idx) {
					var cantrips = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4][idx];
					var spells = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22][idx];
					return cantrips + " cantrips \x26 " + spells + " spells known";
				}),
			},
			"expertise": function () {
				var a = {
					name: "Expertise",
					source: [["SRD24", 32], ["PHB24", 60]],
					minlevel: 2,
					description: levels.map(function (n) {
						return n < 2 ? "" : " [in " + (n < 9 ? 2 : 4) + " skills I'm proficient with]";
					}),
					skillstxt: "Expertise with any two skill proficiencies, and two more at 9th level.",
					extraTimes: levels.map(function (n) { return n < 2 ? 0 : n < 9 ? 2 : 4; }),
					extraname: "Expertise",
					extrachoices: ["Acrobatics", "Animal Handling", "Arcana", "Athletics", "Deception", "History", "Insight", "Intimidation", "Investigation", "Medicine", "Nature", "Perception", "Performance", "Persuasion", "Religion", "Sleight of Hand", "Stealth", "Survival"],
				}
				for (var i = 0; i < a.extrachoices.length; i++) {
					var skill = a.extrachoices[i];
					var attr = skill.toLowerCase();
					a[attr] = {
						name: skill,
						skills: [[skill, "only"]],
						prereqeval: function (v) {
							return v.skillProfsLC.indexOf(v.choice) === -1 ? false : v.skillExpertiseLC.indexOf(v.choice) === -1 ? true : "markButDisable";
						},
					}
				}
				return a;
			}(),
			"jack of all trades": {
				name: "Jack of All Trades",
				source: [["SRD24", 32], ["PHB24", 60]],
				minlevel: 2,
				description: desc("I can add half my Proficiency Bonus to any skill check that doesn't otherwise use it."),
				eval: function () { Checkbox("Jack of All Trades", true); },
				removeeval: function () { Checkbox("Jack of All Trades", false); },
			},
			"subclassfeature3": {
				name: "Bard Subclass",
				source: [["SRD24", 32], ["PHB24", 60]],
				minlevel: 3,
				description: desc('Choose a Bard Subclass using the "Class" button/bookmark or type its name into the "Class" field.'),
			},
			"font of inspiration": {
				name: "Font of Inspiration",
				source: [["SRD24", 32], ["PHB24", 61]],
				minlevel: 5,
				description: desc("I can expend a spell slot (SS" + (typePF ? " 1+" : "") + ") to regain a Bardic Inspiration use " + (typePF ? "and" : "\x26") + " regain all on a Short Rest."),
			},
			"countercharm": {
				name: "Countercharm",
				source: [["SRD24", 33], ["PHB24", 61]],
				minlevel: 7,
				description: desc("As a Reaction when I or a creature within 30 ft fails a save against an effect that applies the Charmed or Frightened condition, I can cause the save to be rerolled with Advantage."),
				action: [["reaction", ""]],
			},
			"magical secrets": {
				name: "Magical Secrets",
				source: [["SRD24", 33], ["PHB24", 61]],
				minlevel: 10,
				description: desc("Whenever I choose prepared spells for my Bard spellcasting feature, I can pick from the Bard, Cleric, Druid, and Wizard spell lists, and they count as Bard spells for me."),
				calcChanges: {
					spellList: [
						function (spList, spName, spType) {
							if (spName === "bard" && spType.indexOf("bonus") === -1) {
								var MagicalSecrets = CreateSpellList({
									"class": ["cleric", "druid", "wizard"],
									level: [1, 9],
								});
								spList.extraspells = spList.extraspells.concat(MagicalSecrets);
							}
						},
						"From 10th level Bard onwards, I can pick 1st-level and higher spells from the Bard, Cleric, Druid, and Wizard spell lists whenever I choose new prepared spells or swap out a previously prepared spell.",
					],
				},
			},
			"superior inspiration": {
				name: "Superior Inspiration",
				source: [["SRD24", 33], ["PHB24", 61]],
				minlevel: 18,
				description: desc("When I roll Initiative and have less than 2 Bardic Inspiration uses, I regain uses until I got 2."),
			},
			"words of creation": {
				name: "Words of Creation",
				source: [["SRD24", 33], ["PHB24", 61]],
				minlevel: 20,
				description: desc([
					"I always have *Power Word Heal* and *Power Word Kill* prepared.",
					"I can target a second creature with these if that creature is within 10 ft of the first target.",
				]),
				spellcastingBonus: [{
					name: "Words of Creation",
					spells: ["power word heal", "power word kill"],
					prepared: ["power word heal", "power word kill"],
					times: 2,
				}],
				spellChanges: {
					"power word heal": {
						description: "2 crea in 10-ft rad heal all HP, not Charmed, Frightened, Paralyzed, Poisoned, Stunned; React to stand",
						changes: "With my Words of Creation feature, I can target a second creature with this spell if that creature is within 10 ft of the first target.",
					},
					"power word kill": {
						description: "2 crea in 10-ft rad die if they have 100 or less current HP, else they take 12d12 Psychic damage",
						changes: "With my Words of Creation feature, I can target a second creature with this spell if that creature is within 10 ft of the first target.",
					},
				},
			},
		},
	},

	"cleric": {
		regExpSearch: /cleric|priest|clergy|acolyte/i,
		name: "Cleric",
		source: [["SRD24", 36], ["PHB24", 69]],
		primaryAbility: "Wisdom",
		abilitySave: 5,
		prereqs: "Wisdom 13",
		improvements: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5],
		die: 8,
		saves: ["Wis", "Cha"],
		skillstxt: {
			primary: "Choose 2: History, Insight, Medicine, Persuasion, or Religion.",
		},
		armorProfs: {
			primary: [true, true, false, true],
			secondary: [true, true, false, true],
		},
		weaponProfs: {
			primary: [true, false],
		},
		startingEquipment: [{
			gold: 7,
			pack: "priest",
			equipright: [
				["Chain shirt", "", 20],
				["Shield", "", 6],
				["Mace", "", 4],
				["Holy Symbol of my choice", "", ""],
			],
			equip1stPage: {
				armor: "Chain Shirt",
				shield: "Shield",
				weapons: ["Mace"],
			},
		}, {
			gold: 110,
		}],
		subclasses: ["Cleric Subclass", ["cleric-life"]],
		subclassGainedLevel: 3,
		spellcastingFactor: 1,
		spellcastingKnown: {
			cantrips: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
			spells: "list",
			prepared: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
		},
		features: {
			"_spellcasting": {
				name: "Spellcasting",
				source: [["SRD24", 36], ["PHB24", 69]],
				minlevel: 1,
				description: desc("I can cast known/prepared Cleric cantrips/spells, using Wisdom as my spellcasting ability. I can use a Holy Symbol as a Spellcasting Focus for them. I can swap out 1 cantrip whenever I gain a Cleric level and change all my prepared Cleric spells whenever I finish a Long Rest."),
				additional: levels.map(function (n, idx) {
					var cantrips = [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5][idx];
					var spells = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22][idx];
					return cantrips + " cantrips known \x26 " + spells + " spells to prepare";
				}),
			},
			"divine order": {
				name: "Divine Order",
				source: [["SRD24", 37], ["PHB24", 70]],
				minlevel: 1,
				description: ' #[Select option with "Choose Feature"]#' + desc('Select a Divine Order using the "Choose Feature" button above.'),
				choices: ["Protector", "Thaumaturge"],
				"protector": {
					name: "Protector Divine Order",
					description: desc("I gain proficiency with Martial weapons and training with Heavy armor."),
					armorProfs: [false, false, true, false],
					weaponProfs: [false, true],
				},
				"thaumaturge": {
					name: "Thaumaturge Divine Order",
					description: desc("I add my Wis mod to my Int (Arcana or Religion) checks and know one extra Cleric cantrip."),
					addMod: [
						{ type: "skill", field: "Arcana", mod: "max(Wis|1)", text: "I add my Wisdom modifier (minimum +1) to my Intelligence (Arcana) checks." },
						{ type: "skill", field: "Religion", mod: "max(Wis|1)", text: "I add my Wisdom modifier (minimum +1) to my Intelligence (Religion) checks." },
					],
					spellcastingBonus: [{
						name: "Thaumaturge Divine Order",
						"class": ["cleric"],
						level: [0, 0],
					}],
				},
			},
			"channel divinity": {
				name: "Channel Divinity",
				source: [["SRD24", 37], ["PHB24", 70]],
				minlevel: 2,
				description: desc("I regain one CD use on a Short Rest. Effects use my Cleric spell save DC. See options below."),
				usages: [0, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4],
				recovery: "Long Rest",
				additional: "regain 1/SR",
			},
			"divine spark": {
				name: "Divine Spark",
				source: [["SRD24", 37], ["PHB24", 70]],
				minlevel: 2,
				description: levels.map(function (n) {
					var dice = n < 7 ? 1 : n < 13 ? 2 : n < 18 ? 3 : 4;
					return desc("As a Magic action, I can use 1 CD to heal " + dice + "d8 + my Wis mod HP or deal that in Necrotic or Radiant damage (my choice) to another I can see within 30 ft. Con save halves the damage.");
				}),
				action: [["action", " (Channel Divinity)"]],
				additional: levels.map(function (n) {
					return n < 2 ? "" : "1 Channel Divinity; " + (n < 7 ? 1 : n < 13 ? 2 : n < 18 ? 3 : 4) + "d8 + Wisdom modifier";
				}),
			},
			"turn undead": {
				name: "Turn Undead",
				source: [["SRD24", 37], ["PHB24", 70]],
				minlevel: 2,
				description: levels.map(function (n) {
					var arr = ["As a Magic action, I can use 1 CD and my Holy Symbol to have each Undead of my choice within 30 ft make a Wis save or be Frightened, Incapacitated, and move away as far as it can on its turn. This lasts for 1 min or until it takes damage, I'm Incapacitated, or I die."];
					if (n >= 5) arr.push("On a failed save, they also take my " + (typePF ? "Wisdom" : "Wis") + " modifier (min 1) number of d8s Radiant damage.");
					return desc(arr);
				}),
				action: [["action", " (Channel Divinity)"]],
				additional: levels.map(function (n) {
					return n < 2 ? "" : n < 5 ? "1 Channel Divinity" : typePF ? "1 CD; Wis mod d8s Radiant dmg" : "1 Channel Divinity; Wis mod d8s Radiant damage";
				}),
			},
			"subclassfeature3": {
				name: "Cleric Subclass",
				source: [["SRD24", 37], ["PHB24", 71]],
				minlevel: 3,
				description: desc('Choose a Cleric Subclass using the "Class" button/bookmark or type its name into the "Class" field.'),
			},
			"sear undead": {
				name: "Sear Undead",
				source: [["SRD24", 37], ["PHB24", 71]],
				minlevel: 5,
				description: " [improves Turn Undead to deal damage]",
			},
			"blessed strikes": { // includes the effects of Improved Blessed Strikes
				name: "Blessed Strikes",
				source: [["SRD24", 38], ["PHB24", 71]],
				minlevel: 7,
				description: ' #[Select option with "Choose Feature"]#' + desc('Select a Blessed Strikes option using the "Choose Feature" button above.'),
				choices: ["Divine Strike", "Potent Spellcasting"],
				"divine strike": {
					name: "Divine Strike",
					description: levels.map(function (n) {
						var dice = n < 14 ? 1 : 2;
						return n < 7 ? "" : desc("Once per turn I can deal +" + dice + "d8 Radiant/Necrotic damage to a creature I hit with a weapon.");
					}),
					additional: levels.map(function (n) {
						return n < 7 ? "" : "+" + (n < 14 ? 1 : 2) + "d8 Radiant or Necrotic damage";
					}),
					calcChanges: {
						atkAdd: [
							function (fields, v) {
								if (classes.known.cleric && v.isWeapon && !v.isDC) {
									fields.Description += (fields.Description ? "; " : "") + "1/turn +" + (classes.known.cleric.level < 14 ? 1 : 2) + "d8 Radiant/Necrotic damage";
								}
							},
							"Once per turn when I hit a creature with an attack roll using a weapon, I can deal the target extra Necrotic or Radiant damage (my choice).",
						],
					},
				},
				"potent spellcasting": {
					name: "Potent Spellcasting",
					description: levels.map(function (n) {
						return desc(n < 14 ? "I add my Wisdom modifier to the damage I deal with my Cleric cantrips." : "My Cleric cantrips get my Wisdom modifier added to their damage. When I deal damage with one, I can grant myself or a creature within 60 ft twice my " + (typePF ? "Wisdom" : "Wis") + " modifier in Temp " + (typePF ? "Hit Points." : "HP."));
					}),
					calcChanges: GenericClassFeatures["potent spellcasting"].calcChanges,
				},
				choiceDependencies: [{
					feature: "improved blessed strikes",
				}],
			},
			"divine intervention": {
				name: "Divine Intervention",
				source: [["SRD24", 38], ["PHB24", 71]],
				minlevel: 10,
				description: desc("As a Magic action, I can cast one Cleric spell of level 5 or lower of my choice that doesn't require a Reaction to cast. I cast it without requiring a spell slot or Material components."),
				action: [["action", ""]],
				usages: 1,
				recovery: "Long Rest",
			},
			"improved blessed strikes": {
				name: "Improved Blessed Strikes",
				source: [["SRD24", 38], ["PHB24", 71]],
				minlevel: 14,
				description: ' #[Select option with "Choose Feature"]#' + desc('Select a Blessed Strikes option using the "Choose Feature" button above.'),
				choices: ["divine strike", "potent spellcasting"],
				choicesNotInMenu: true,
				"divine strike": {
					name: "Improved Divine Strike",
					description: " [damage increases to 2d8]",
				},
				"potent spellcasting": {
					name: "Improved Potent Spellcasting",
					description: " [grants Temporary Hit Points]",
				},
			},
			"greater divine intervention": {
				name: "Greater Divine Intervention",
				source: [["SRD24", 38], ["PHB24", 71]],
				minlevel: 20,
				description: desc([
					"When I use Divine Intervention, I can choose *Wish* when I select a spell.",
					"If I do so, I can't use Divine Intervention again until I finish 2d4 Long Rests.",
				]),
			},
		},
	},

	"druid": {
		regExpSearch: /druid/i,
		name: "Druid",
		source: [["SRD24", 41], ["PHB24", 79]],
		primaryAbility: "Wisdom",
		abilitySave: 5,
		prereqs: "Wisdom 13",
		improvements: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5],
		die: 8,
		saves: ["Int", "Wis"],
		skillstxt: {
			primary: "Choose 2: Arcana, Animal Handling, Insight, Medicine, Nature, Perception, Religion, or Survival.",
		},
		toolProfs: {
			primary: ["Herbalism Kit"],
		},
		armorProfs: {
			primary: [true, false, false, true],
			secondary: [true, false, false, true],
		},
		weaponProfs: {
			primary: [true, false],
		},
		startingEquipment: [{
			gold: 9,
			pack: "explorer",
			equipleft: [
				["Herbalism kit", "", 3],
			],
			equipright: [
				["Leather armor", "", 10],
				["Shield", "", 6],
				["Sickle", "", 2],
				["Wooden staff druidic focus", "", 4],
			],
			equip1stPage: {
				armor: "Leather",
				shield: "Shield",
				weapons: ["Sickle", "Quarterstaff"],
			},
		}, {
			gold: 50,
		}],
		subclasses: ["Druid Subclass", ["druid-land"]],
		subclassGainedLevel: 3,
		spellcastingFactor: 1,
		spellcastingKnown: {
			cantrips: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
			spells: "list",
			prepared: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
		},
		features: {
			"_spellcasting": {
				name: "Spellcasting",
				source: [["SRD24", 41], ["PHB24", 79]],
				minlevel: 1,
				description: desc("I can cast known/prepared Druid cantrips/spells, using Wisdom as my spellcasting ability. I can use a Druidic Focus as a Spellcasting Focus for them. I can swap out 1 cantrip whenever I gain a Druid level and change all my prepared Druid spells whenever I finish a Long Rest."),
				additional: levels.map(function (n, idx) {
					var cantrips = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4][idx];
					var spells = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22][idx];
					return cantrips + " cantrips known \x26 " + spells + " spells to prepare";
				}),
			},
			"druidic": {
				name: "Druidic",
				source: [["SRD24", 42], ["PHB24", 80]],
				minlevel: 1,
				description: desc("I always have *Speak with Animals* prepared. I know Druidic. I can leave hidden messages in it. Druidic speakers understand, but others need a DC 15 Investigation check just to spot " + (typePF ? "them." : "it.")),
				languageProfs: ["Druidic"],
				spellcastingBonus: [{
					name: "Always prepared",
					spells: ["speak with animals"],
					selection: ["speak with animals"],
					firstCol: "markedbox",
				}],
			},
			"primal order": {
				name: "Primal Order",
				source: [["SRD24", 42], ["PHB24", 80]],
				minlevel: 1,
				description: ' #[Select option with "Choose Feature"]#' + desc('Select a Primal Order using the "Choose Feature" button above.'),
				choices: ["Magician", "Warden"],
				"magician": {
					name: "Magician Primal Order",
					description: desc("I add my Wis mod to my Int (Arcana or Nature) checks and know one extra Druid cantrip."),
					addMod: [
						{ type: "skill", field: "Arcana", mod: "max(Wis|1)", text: "I add my Wisdom modifier (minimum +1) to my Intelligence (Arcana) checks." },
						{ type: "skill", field: "Nature", mod: "max(Wis|1)", text: "I add my Wisdom modifier (minimum +1) to my Intelligence (Nature) checks." },
					],
					spellcastingBonus: [{
						name: "Magician Primal Order",
						"class": ["druid"],
						level: [0, 0],
					}],
				},
				"warden": {
					name: "Warden Primal Order",
					description: desc("I gain proficiency with Martial weapons and training with Medium armor."),
					armorProfs: [false, true, false, false],
					weaponProfs: [false, true],
				},
			},
			"wild shape": {
				name: "Wild Shape",
				source: [["SRD24", 42], ["PHB24", 80]],
				minlevel: 2,
				description: " (see 3rd page)",
				usages: levels.map(function (n) {
					return n < 2 ? "" : n < 6 ? 2 : n < 17 ? 3 : 4;
				}),
				recovery: "Long Rest",
				additional: "regain 1/SR",
				action: [["bonus action", " (start/end)"]],
				wildshapePageInfo: {
					tempHP: levels,
					duration: levels.map(function (n) {
						return Math.floor(n / 2) + " hour" + (n > 3 ? "s" : "");
					}),
					knownForms: levels.map(function (n) {
						var knownForms = n < 4 ? 4 : n < 8 ? 6 : 8;
						return knownForms + (typePF ? " Beast forms" : " Beast");
					}),
					limitations: levels.map(function (n) {
						var CR = n < 4 ? "1/4" : "1/2";
						return n < 8 ? "max CR " + CR + ", no Fly Speed" : "CR 1 or lower";
					}),
				},
				"wild shape rules": {
					name: "Wild Shape Rules",
					source: [["SRD24", 42], ["PHB24", 80]],
					extraname: "Druid 2",
					description: levels.map(function (n) {
						if (n < 2) return "";
						var duration = Math.floor(n / 2) + " hour" + (n > 3 ? "s" : "");
						var knownForms = n < 4 ? 4 : n < 8 ? 6 : 8;
						var CR = n < 4 ? "1/4" : n < 8 ? "1/2" : 1;
						var canFly = n < 8 ? "can't" : "can";
						return desc([
							"As a Bonus Action, I can expend a Wild Shape (WS) use to shape-shift into a known Beast form and gain **" + n + " Temp HP** (Druid level). I stay in that form for **" + duration + "** (half Druid level), until I use Wild Shape again, end it as a Bonus Action, become Incapacitated, or die.",
							"I have **" + knownForms + " known forms** of **max CR " + CR + "** that **" + canFly + " have a Fly Speed**. " + (typePF ? "Whenever I finish" : "After") + " a Long Rest, I can change one known form for another eligible Beast form.",
							"In Wild Shape, I use the Beast's stats, but retain my type, HP, HD, Int, Wis, Cha, feats, class features, and ability to speak. I retain my skill and save proficiencies with my Prof" + (typePF ? "iciency" : "") + " Bonus and gain the beast's, using its bonus if higher. I can't cast spells, but shape-shifting doesn't break concentration. I choose what equipment falls to the ground, merges, or stays worn.",
							"Use the Wild Shape page to track known forms and their stats.",
						]);
					}),
				},
				autoSelectExtrachoices: [{
					extrachoice: "wild shape rules",
				}],
			},
			"wild companion": {
				name: "Wild Companion",
				source: [["SRD24", 43], ["PHB24", 81]],
				minlevel: 2,
				description: desc("As a Magic action, I can expend a spell slot or a Wild Shape use to cast *Find Familiar* without Material components. The familiar is Fey and disappears when I finish a Long Rest."),
				additional: "1 Wild Shape use or spell slot",
				spellcastingBonus: [{
					name: "Wild Companion",
					spells: ["find familiar"],
					selection: ["find familiar"],
					firstCol: "markedbox",
				}],
				spellChanges: {
					"find familiar": {
						time: "Act",
						components: "V,S",
						compMaterial: "",
						duration: "Instant., till LR",
						description: "Gain the services of a familiar until next LR; Bns see through its eyes; it can deliver touch spells; see B",
						changes: "Using my Wild Companion feature, I can cast *Find Familiar* as an action without Material components. When cast this way, the familiar is Fey and disappears when I finish a Long Rest.",
					},
				},
			},
			"subclassfeature3": {
				name: "Druid Subclass",
				source: [["SRD24", 43], ["PHB24", 81]],
				minlevel: 3,
				description: desc('Choose a Druid Subclass using the "Class" button/bookmark or type its name into the "Class" field.'),
			},
			"wild resurgence": {
				name: "Wild Resurgence",
				source: [["SRD24", 43], ["PHB24", 81]],
				minlevel: 5,
				description: desc("Once on each of my turns when I'm out of WS uses, I can expend a spell slot to regain one. Once per " + (typePF ? "Long Rest" : "LR") + ", I can expend a WS use to gain a 1st-level spell slot. Both require no action."),
				usages: 1,
				recovery: "Long Rest",
				additional: "WS to lvl 1 SS",
			},
			"elemental fury": { // includes the effects of Improved Elemental Fury
				name: "Elemental Fury",
				source: [["SRD24", 43], ["PHB24", 81]],
				minlevel: 7,
				description: ' #[Select option with "Choose Feature"]#' + desc('Select an Elemental Fury option using the "Choose Feature" button above.'),
				choices: ["Potent Spellcasting", "Primal Strike"],
				"potent spellcasting": {
					name: "Potent Spellcasting",
					description: levels.map(function (n) {
						return desc(n < 15 ? "I add my Wisdom modifier to the damage I deal with my Druid cantrips." : "My Druid cantrips add my Wis mod to damage and have 300 ft range if it's 10 ft or more.");
					}),
					calcChanges: {
						atkCalc: [
							function (fields, v, output) {
								if (v.thisWeapon[3] && /\bdruid\b/.test(v.thisWeapon[4]) && SpellsList[v.thisWeapon[3]].level === 0 && /\d/.test(fields.Damage_Die)) {
									output.extraDmg += Number(What("Wis Mod"));
								};
							},
							"My Druid cantrips get my Wisdom modifier added to their damage.",
						],
						spellAdd: [
							function (spellKey, spellObj, spName) {
								var wisMod = Number(What("Wis Mod"));
								if (spellObj.psionic || spellObj.level !== 0 || spName.indexOf("druid") == -1 || wisMod <= 0) return;
								return genericSpellDmgEdit(spellKey, spellObj, "\\w+\\.?", wisMod);
							},
							"My Druid cantrips get my Wisdom modifier added to their damage.",
						],
					},
				},
				"primal strike": {
					name: "Primal Strike",
					description: levels.map(function (n) {
						var dice = n < 15 ? 1 : 2;
						return n < 7 ? "" : desc("Once per turn, I can deal +" + dice + "d8 Cold, Fire, Lightning, or Thunder damage to a creature I hit with a weapon or a Beast form's attack in Wild Shape.");
					}),
					additional: levels.map(function (n) {
						return n < 7 ? "" : "+" + (n < 15 ? 1 : 2) + "d8 damage";
					}),
					calcChanges: {
						atkAdd: [
							function (fields, v) {
								if (classes.known.druid && v.isWeapon && !v.isDC) {
									fields.Description += (fields.Description ? "; " : "") + "1/turn +" + (classes.known.druid.level < 15 ? 1 : 2) + "d8 Cold/Fire/Lightn./Thunder damage";
								}
							},
							"Once per turn when I hit a creature with an attack roll using a weapon or a Beast form's attack in Wild Shape, I can deal the target extra Cold, Fire, Lightning, or Thunder damage (my choice).",
						],
						wildshapeCallback: [
							function (prefix, fieldNo, oWildshape, sCrea) {
								if (!classes.known.druid) return;
								var lvl = classes.known.druid.level < 15 ? 7 : 15;
								var dice = classes.known.druid.level < 15 ? 1 : 2;
								oWildshape.wildshapeTraits.push({
									name: "Primal Strike",
									description: "(Druid " + lvl + "). Once per turn after a hit, deal +" + dice + "d8 Cold, Fire, Lightning, or Thunder damage.",
									joinString: " ",
								});
							},
							"Once per turn when I hit a creature with an attack roll using a weapon or a Beast form's attack in Wild Shape, I can deal the target extra Cold, Fire, Lightning, or Thunder damage (my choice).",
						],
					},
				},
				choiceDependencies: [{
					feature: "improved elemental fury",
				}],
			},
			"improved elemental fury": {
				name: "Improved Elemental Fury",
				source: [["SRD24", 43], ["PHB24", 81]],
				minlevel: 15,
				description: ' #[Select option with "Choose Feature"]#' + desc('Select an Elemental Fury option using the "Choose Feature" button above.'),
				choices: ["potent spellcasting", "primal strike"],
				choicesNotInMenu: true,
				"potent spellcasting": {
					name: "Improved Potent Spellcasting",
					description: " [cantrips have 300 ft range]",
					calcChanges: {
						atkAdd: [
							function (fields, v, output) {
								// only process selected cantrips for the druid class, and only if they have a number in the range attribute in their SpellsList entry to avoid false positives with Produce Flame and the like
								if (v.thisWeapon[3] && /\bdruid\b/.test(v.thisWeapon[4]) && SpellsList[v.thisWeapon[3]].level === 0 && /\d/.test(SpellsList[v.thisWeapon[3]].range)) {
									var name = "improved potent spellcasting";
									var addition = "fixed 300";
									var useRange = v.rangeObject ? v.rangeObject : fields.Range;
									var stopFunction = function (sRange, nRangeFT) { return nRangeFT < 10; };
									v.rangeObject = amendRangeObject(useRange, name, addition, stopFunction);
									// Test if something changed
									if (v.rangeObject && v.rangeObject.result !== fields.Range) {
										fields.Range = v.rangeObject.result;
									};
								};
							},
							"My Druid cantrips with a range of 10 ft or greater have their range increased to 300 ft.",
							10,
						],
						spellAdd: [
							function (spellKey, spellObj, spName) {
								if (!spellObj.psionic && spellObj.level === 0 && spName.indexOf("druid") !== -1) {
									var name = "improved potent spellcasting";
									var addition = "fixed 300";
									var useRange = spellObj.rangeObject ? spellObj.rangeObject : spellObj.range;
									var stopFunction = function (sRange, nRangeFT) { return nRangeFT < 10; };
									spellObj.rangeObject = amendRangeObject(useRange, name, addition, stopFunction);
									// Test if something changed
									if (spellObj.rangeObject && spellObj.rangeObject.result !== spellObj.range) {
										spellObj.range = spellObj.rangeObject.result;
										return true;
									};
								}
							},
							"My Druid cantrips with a range of 10 ft or greater have their range increased to 300 ft.",
							10,
						],
					},
				},
				"primal strike": {
					name: "Improved Primal Strike",
					description: " [damage increases to 2d8]",
				},
			},
			"beast spells": {
				name: "Beast Spells",
				source: [["SRD24", 43], ["PHB24", 81]],
				minlevel: 18,
				description: desc("I can cast spells in Wild Shape, except spells with costly or consumed Material components."),
			},
			"archdruid": {
				name: "Archdruid",
				source: [["SRD24", 43], ["PHB24", 82]],
				minlevel: 20,
				description: desc([
					"***Evergreen Wild Shape***. When I roll Initiative and have no Wild Shape uses, I regain one.",
					"***Nature Magician***. Once per Long Rest, I can convert Wild Shape uses into a spell slot at a rate of 2 spell levels per expended Wild Shape use. This requires no action.",
					"***Longevity***. For every ten years that pass, my body ages only one.",
				]),
				usages: 1,
				recovery: "Long Rest",
				additional: "WS to SS, lvl 2/WS",
			},
		},
	},

	"fighter": {
		regExpSearch: /^(?=.*fighter)(?!.*(barbarian|monk|paladin|ranger)).*$/i,
		name: "Fighter",
		source: [["SRD24", 47], ["PHB24", 91]],
		primaryAbility: "Strength or Dexterity",
		prereqs: "Strength 13 or Dexterity 13",
		die: 10,
		improvements: [0, 0, 0, 1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 5, 5, 6, 6, 6, 7, 7],
		saves: ["Str", "Con"],
		skillstxt: {
			primary: "Choose 2: Acrobatics, Animal Handling, Athletics, History, Insight, Intimidation, Persuasion, Perception, or Survival.",
		},
		armorProfs: {
			primary: [true, true, true,  true],
			secondary: [true, true, false, true],
		},
		weaponProfs: {
			primary: [true,  true],
			secondary: [false, true],
		},
		startingEquipment: [{
			gold: 4,
			pack: "dungeoneer",
			equipright: [
				["Chain mail", "", 55],
				["Greatsword", "", 6],
				["Flail", "", 2],
				["Javelins", 8, 2],
			],
			equip1stPage: {
				armor: "Chain Mail",
				weapons: ["Greatsword", "Flail", "Javelin"],
				ammo: [["Javelins", 8]],
			},
		}, {
			gold: 11,
			pack: "dungeoneer",
			equipright: [
				["Studded leather armor", "", 13],
				["Scimitar", "", 3],
				["Shortsword", "", 2],
				["Longbow", "", 2],
				["Quiver, with:", "", 2],
				["Arrows", 20, 0.05],
			],
			equip1stPage: {
				armor: "Studded Leather",
				weapons: ["Longbow", "Scimitar", "Shortsword"],
				ammo: [["Arrows", 20]],
			},
		}, {
			gold: 155,
		}],
		subclasses: ["Fighter Subclass", ["fighter-champion"]],
		subclassGainedLevel: 3,
		attacks: levels.map(function (n) { return n < 5 ? 1 : n < 11 ? 2 : n < 20 ? 3 : 4; }),
		features: {
			"fighting style": {
				name: "Fighting Style",
				source: [["SRD24", 47], ["PHB24", 91]],
				minlevel: 1,
				description: ' #[Select option with "Choose Feature"]#' + desc([
					'Choose a Fighting Style Feat using the "Choose Feature" button above.',
					"I can swap this fighting style for another whenever I gain a Fighter level.",
				]),
				choicesFightingStyles: {
					description: desc("I can swap this fighting style for another whenever I gain a Fighter level."),
				},
			},
			"second wind": { // includes Tactical Shift
				name: "Second Wind",
				source: [["SRD24", 48], ["PHB24", 91]],
				minlevel: 1,
				description: levels.map(function (n) {
					var text = "As a Bonus Action, I can regain 1d10 + " + n + " (Fighter level) HP";
					if (n >= 5) text += " and I can move up to half my Speed without provoking Opportunity Attacks";
					text += ".";
					return desc(text);
				}),
				additional: levels.map(function (n) { return "1d10+" + n + ", regain 1/SR"; }),
				usages: levels.map(function (n) { return n < 4 ? 2 : n < 10 ? 3 : 4; }),
				recovery: "Long Rest",
				action: [["bonus action", ""]],
			},
			"weapon mastery": {
				name: "Weapon Mastery",
				source: [["SRD24", 48], ["PHB24", 91]],
				minlevel: 1,
				description: levels.map(function (n) {
					var text = [
						"I gain mastery with a number of Simple/Martial weapons. Whenever I finish a Long Rest,",
						'I can change one of these choices. Use the "Choose Feature" button above to select them.',
					];
					return n < 18 ? desc(text) : " (change 1/Long Rest)";
				}),
				additional: levels.map(function (n) {
					return (n < 4 ? 3 : n < 10 ? 4 : n < 16 ? 5 : 6) + " Weapon Masteries";
				}),
				extraTimes: levels.map(function (n) {
					return n < 4 ? 3 : n < 10 ? 4 : n < 16 ? 5 : 6;
				}),
				extraname: "Weapon Mastery",
				choicesWeaponMasteries: true,
				autoSelectExtrachoices: [{ // For Tactical Master
					extrachoice: "push",
					minlevel: 9,
				}, {
					extrachoice: "sap",
					minlevel: 9,
				}, {
					extrachoice: "slow",
					minlevel: 9,
				}],
			},
			"action surge": {
				name: "Action Surge",
				source: [["SRD24", 48], ["PHB24", 91]],
				minlevel: 2,
				description: levels.map(function (n) {
					return desc("On my turn I can take an additional action, except the Magic action." + (n < 17 ? "" : " Only once per turn."));
				}),
				usages: levels.map(function (n) {
					return n < 2 ? 0 : n < 17 ? 1 : 2;
				}),
				recovery: "Short Rest",
			},
			"tactical mind": {
				name: "Tactical Mind",
				source: [["SRD24", 48], ["PHB24", 91]],
				minlevel: 2,
				description: desc("If I fail an ability check, I can expend a Second Wind to add 1d10. If still fail, not expended."),
				additional: "1 Second Wind",
			},
			"subclassfeature3": {
				name: "Fighter Subclass",
				source: [["SRD24", 48], ["PHB24", 92]],
				minlevel: 3,
				description: desc('Choose a Fighter Subclass using the "Class" button/bookmark or type its name into the "Class" field.'),
			},
			"tactical shift": {
				name: "Tactical Shift",
				source: [["SRD24", 48], ["PHB24", 92]],
				minlevel: 5,
				description: " [improves Second Wind: move half Speed]",
			},
			"indomitable": {
				name: "Indomitable",
				source: [["SRD24", 48], ["PHB24", 92]],
				minlevel: 9,
				description: levels.map(function (n) {
					return n < 9 ? "" : desc("When I fail a save, I can reroll it with a +" + n + " (Fighter level), but must keep the new result.");
				}),
				additional: levels.map(function (n) {
					return n < 9 ? "" : "reroll with +" + n;
				}),
				usages: levels.map(function (n) {
					return n < 9 ? 0 : n < 13 ? 1 : n < 17 ? 2 : 3;
				}),
				recovery: "Long Rest",
			},
			"tactical master": {
				name: "Tactical Master",
				source: [["SRD24", 48], ["PHB24", 92]],
				minlevel: 9,
				description: desc("I can use the Push, Sap, or Slow mastery instead of a weapon's own mastery property."),
			},
			"studied attacks": {
				name: "Studied Attacks",
				source: [["SRD24", 48], ["PHB24", 92]],
				minlevel: 13,
				description: desc("If I miss an attack, I have Adv on next attack vs same creature before my next turn ends."),
			},
		},
	},

	"monk": {
		regExpSearch: /^((?=.*(monk|monastic))|(((?=.*martial)(?=.*(artist|arts)))|((?=.*spiritual)(?=.*warrior))))(?!.*(barbarian|fighter|paladin|ranger)).*$/i,
		name: "Monk",
		source: [["SRD24", 49], ["PHB24", 101]],
		primaryAbility: "Dexterity and Wisdom",
		abilitySave: 5,
		prereqs: "Dexterity 13 and Wisdom 13",
		die: 8,
		improvements: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5],
		saves: ["Str", "Dex"],
		toolProfs: {
			primary: [["An Artisan's Tool or Musical Instrument", 1]],
		},
		skillstxt: {
			primary: "Choose 2: Acrobatics, Athletics, History, Insight, Religion, or Stealth.",
		},
		weaponProfs: {
			primary: [true, false, ["Light Martial Weapons"]],
		},
		startingEquipment: [{
			gold: 11,
			pack: "explorer",
			equipright: [
				["Spear", "", 3],
				["Daggers", 5, 1],
				["Choice of Artisan's Tools or Musical Instrument I'm proficient with", "", ""],
			],
			equip1stPage: {
				weapons: ["Spear", "Dagger"],
				ammo: [["Daggers", 5]],
			},
		}, {
			gold: 50,
		}],
		subclasses: ["Monastic Tradition", ["monk-open hand"]],
		subclassGainedLevel: 3,
		attacks: [1, 1, 1, 1, 2],
		features: {
			"martial arts": {
				name: "Martial Arts",
				source: [["SRD24", 50], ["PHB24", 101]],
				minlevel: 1,
				description: desc([
					"Monk weapons: Unarmed Strike, Simple Melee weapons, and Light Martial Melee weapons.",
					"When wielding only Monk weapons and no armor or shield, I can use Dex instead of Str, use my Martial Arts die instead of the weapon's, and do an Unarmed Strike as a Bonus Action.",
				]),
				additional: levels.map(function (n) {
					var die = n < 5 ? 6 : n < 11 ? 8 : n < 17 ? 10 : 12;
					return "1d" + die;
				}),
				action: [["bonus action", "Unarmed Strike"]],
				calcChanges: {
					atkAdd: [
						function (fields, v) {
							// Stop if no Monk levels are present
							var n = classes.known.monk ? classes.known.monk.level : false;
							if (!n) return;
							// Mark light martial weapons as proficient if Monk is the primary class
							var isLightMartial = /martial/i.test(v.theWea.type) && /\blight\b/i.test(fields.Description);
							if ( isLightMartial && !fields.Proficiency && classes.primary === "monk" ) {
								fields.Proficiency = true;
							};
							// The rest is for Monk weapons, so stop if explicitly set to false
							if ( v.theWea.monkweapon === false ) return;
							// Change damage die and used ability if a Monk weapon
							if ( v.theWea.monkweapon || ( v.isMeleeWeapon && ( isLightMartial || /simple/i.test(v.theWea.type) ) ) ) {
								v.theWea.monkweapon = true;
								// Improve the damage die if there is one and the Martial Arts die is better
								var aMonkDie = n < 5 ? 6 : n < 11 ? 8 : n < 17 ? 10 : 12;
								var rxDice = /(\d+)d?(\d*)/;
								if (rxDice.test(fields.Damage_Die)) {
									var curDie = fields.Damage_Die.match(rxDice);
									var curDieSize = Math.max(Number(curDie[1]), 1) * Math.max(Number(curDie[2]), 1);
									if (curDieSize < aMonkDie) {
										fields.Damage_Die = fields.Damage_Die.replace(curDie[0], "1d" + aMonkDie);
									}
								}
								// Set the ability to the highest of Str and Dex, if currently one of those or lower than Str or Dex
								if (fields.Mod === 1 || fields.Mod === 2 || What(AbilityScores.abbreviations[fields.Mod - 1] + " Mod") < What(AbilityScores.abbreviations[v.StrDex - 1] + " Mod")) {
									fields.Mod = v.StrDex;
								}
							};
						},
						"I can use either Strength or Dexterity and my Martial Arts damage die in place of the normal damage die for any 'Monk Weapons', which include Unarmed Strike, Simple melee weapons, and Martial melee weapons with the Light property.",
						5,
					],
				},
			},
			"unarmored defense": {
				name: "Unarmored Defense",
				source: [["SRD24", 50], ["PHB24", 101]],
				minlevel: 1,
				description: desc("Without armor and no shield, my AC is 10 + Dexterity modifier + Wisdom modifier."),
				armorOptions: [{
					regExpSearch: /justToAddToDropDownAndAffectWildShape/,
					name: "Unarmored Defense (Wis)",
					source: [["SRD24", 50], ["PHB24", 101]],
					ac: "10+Wis",
					affectsWildShape: true,
					selectNow: true,
				}],
			},
			"monk's focus": {
				name: "Monk's Focus",
				source: [["SRD24", 50], ["PHB24", 101]],
				minlevel: 2,
				description: " (see third page)",
				limfeaname: "Focus Points",
				usages: levels.map(function (n) { return n < 2 ? "" : n }),
				recovery: "Short Rest",
				extraname: "Focus Feature",
				action: [["bonus action", "Dash / Disengage"]],
				"flurry of blows": {
					name: "Flurry of Blows",
					source: [["SRD24", 50], ["PHB24", 102]],
					description: levels.map(function (n) {
						return desc("As a Bonus Action, I can make " + (n < 10 ? "two" : "three") + " Unarmed Strikes.");
					}),
					additional: "1 Focus Point",
					action: [["bonus action", " (1 FP)"]],
				},
				"patient defense": {
					name: "Patient Defense",
					source: [["SRD24", 50], ["PHB24", 102]],
					description: levels.map(function (n) {
						return desc(n < 10 ?
							"As a Bonus Action, I can take the Disengage action. As a Bonus Action, I can expend 1 Focus Point to take both the Disengage and the Dodge actions." :
							"As a Bonus Action, I can take the Disengage action or, if I expend 1 Focus Point, take both the Disengage and Dodge actions and gain Temp HP equal to 2 rolls of my Martial Arts die."
						);
					}),
					additional: levels.map(function (n) {
						return n < 10 ? "0 or 1 Focus Point" : "0 or 1 Focus Point; 2d" + (n < 11 ? 8 : n < 17 ? 10 : 12) + " Temp HP";
					}),
					action: [["bonus action", " (Disengage \x26 Dodge; 1 FP)"]],
				},
				"step of the wind": {
					name: "Step of the Wind",
					source: [["SRD24", 51], ["PHB24", 102]],
					description: levels.map(function (n) {
						return desc(n < 10 ?
							"As a Bonus Action, I can take the Dash action. As a Bonus Action, I can " + (typePF ? "expend" : "use") + " 1 Focus Point to take both the Disengage and the Dash actions and double my jump distance for the turn." :
							"As a Bonus Action, I can take the Dash action. As a Bonus Action, I can expend 1 Focus Point to take both the Disengage and Dash actions, double my jump distance for the turn, and choose a willing Large or smaller creature within 5 ft to move with me until the end of my turn. The creature's movement doesn't provoke Opportunity Attacks."
						);
					}),
					additional: "0 or 1 Focus Point",
					action: [["bonus action", " (Disengage \x26 Dash; 1 FP)"]],
				},
				autoSelectExtrachoices: [{
					extrachoice: "flurry of blows",
				}, {
					extrachoice: "patient defense",
				}, {
					extrachoice: "step of the wind",
				}],
			},
			"unarmored movement": {
				name: "Unarmored Movement",
				source: [["SRD24", 51], ["PHB24", 102]],
				minlevel: 2,
				description: desc("My speed increases while I'm not wearing armor or wielding a shield."),
				additional: levels.map(function (n) {
					var spd = n < 2 ? 0 : n < 6 ? 10 : n < 10 ? 15 : n < 14 ? 20 : n < 18 ? 25 : 30;
					return !spd ? "" : "+" + spd + " ft";
				}),
				changeeval: function (lvl) {
					var n = lvl[1];
					var spd = n < 2 ? 0 : n < 6 ? 10 : n < 10 ? 15 : n < 14 ? 20 : n < 18 ? 25 : 30;
					SetProf("speed", !!spd, { allModes: "+" + spd }, "Monk: Unarmored Movement");
				},
			},
			"uncanny metabolism": {
				name: "Uncanny Metabolism",
				source: [["SRD24", 51], ["PHB24", 102]],
				minlevel: 2,
				description: desc("When I roll initiative, I can regain all Focus Points and heal 1 Martial Arts die + Monk level."),
				usages: 1,
				recovery: "Long Rest",
				additional: levels.map(function (n) {
					if (n < 2) return "";
					var die = n < 5 ? 6 : n < 11 ? 8 : n < 17 ? 10 : 12;
					return "1d" + die + "+" + n;
				}),
			},
			"deflect attacks": {
				name: "Deflect Attacks",
				source: [["SRD24", 51], ["PHB24", 102]],
				minlevel: 3,
				description: levels.map(function (n) {
					var dmgType = n < 13 ? "Bludgeoning, Piercing, or Slashing " : "";
					var fp = n < 13 && !typePF ? "FP" : "Focus Point";
					return desc("As a Reaction when I take " + dmgType + "damage from an attack roll, I can reduce it by 1d10 + Monk level + my Dex mod. If reduced to 0, I can expend 1 " + fp + " to redirect it to a creature I can see within 5 ft (or 60 ft if it was a ranged attack), which must make a Dex save or take two Martial Arts dice + Dex mod damage of the same type.");
				}),
				action: [["reaction", "Deflect Attack (1 FP to redirect)"]],
				additional: levels.map(function (n) {
					if (n < 3) return "";
					var die = n < 5 ? 6 : n < 11 ? 8 : n < 17 ? 10 : 12;
					var part1 = typePF ? "" : " mod";
					var part2 = typePF ? "" : n < 10 ? " md" : " m";
					return "1d10+" + n + "+Dex" + part1 + "; 1 FP: redirect 2d" + die + "+Dex" + part2;
				}),
			},
			"subclassfeature3": {
				name: "Monk Subclass",
				source: [["SRD24", 51], ["PHB24", 103]],
				minlevel: 3,
				description: desc('Choose a Monk Subclass using the "Class" button/bookmark or type its name into the "Class" field.'),
			},
			"slow fall": {
				name: "Slow Fall",
				source: [["SRD24", 51], ["PHB24", 103]],
				minlevel: 4,
				description: desc("As a Reaction when I fall, I can reduce the damage I take from it by " + (typePF ? "five times" : "5\xD7") + " my Monk level."),
				additional: levels.map(function (n) {
					return n < 4 ? "" : (n * 5) + " less falling damage";
				}),
				action: [["reaction", ""]],
			},
			"stunning strike": {
				name: "Stunning Strike",
				source: [["SRD24", 51], ["PHB24", 103]],
				minlevel: 5,
				"stunning strike": {
					name: "Stunning Strike",
					extraname: "Monk 5",
					source: [["SRD24", 51], ["PHB24", 103]],
					description: desc("Once per turn when I hit a creature with a Monk weapon, I can expend 1 Focus Point to have it make a Constitution save. *Failure:* it is Stunned. *Success:* its Speed is halved and the next attack against it has Advantage. These effects last until the start of my next turn."),
					additional: "1 Focus Point",
				},
				autoSelectExtrachoices: [{ extrachoice: "stunning strike" }],
			},
			"empowered strikes": {
				name: "Empowered Strikes",
				source: [["SRD24", 51], ["PHB24", 103]],
				minlevel: 6,
				description: desc("I can deal Force damage with my Unarmed Strike instead of its normal damage type."),
				calcChanges: {
					atkAdd: [
						function (fields, v) {
							if (v.baseWeaponName === "unarmed strike" && DamageTypes[fields.Damage_Type.toLowerCase()] && !/force/i.test(fields.Damage_Type)) {
								var shortOldType = fields.Damage_Type.replace(/(tic|(eon)?ing)$/i, ".").capitalize();
								fields.Damage_Type = shortOldType + "/Force";
							};
						},
						"I can deal Force damage with my Unarmed Strike instead of its normal damage type.",
					],
				},
			},
			"evasion": {
				name: "Evasion",
				source: [["SRD24", 51], ["PHB24", 103]],
				minlevel: 7,
				description: " [if not Incapacitated]" + desc("When I make a Dex save to halve damage, I instead take none if I succeed and half if I fail."),
				savetxt: { text: ["**Dex Save for Half**. *Failure:* half dmg, *Success:* no dmg"] },
			},
			"acrobatic movement": {
				name: "Acrobatic Movement",
				source: [["SRD24", 51], ["PHB24", 103]],
				minlevel: 9,
				description: desc("If without armor or shield, I can move on vertical surfaces or across liquids during my turn."),
			},
			"heightened focus": {
				name: "Heightened Focus",
				source: [["SRD24", 51], ["PHB24", 103]],
				minlevel: 10,
				description: " [improves Focus Features]",
			},
			"self-restoration": {
				name: "Self-Restoration",
				source: [["SRD24", 52], ["PHB24", 103]],
				minlevel: 10,
				description: desc("At the end of each of my turns, I can cure myself of one of these conditions: Charmed, Frightened, or Poisoned. Forgoing food and drink doesn't give me levels of Exhaustion."),
			},
			"deflect energy": {
				name: "Deflect Energy",
				source: [["SRD24", 52], ["PHB24", 103]],
				minlevel: 13,
				description: " [improves Deflect Attacks: any damage type]",
			},
			"disciplined survivor": {
				name: "Disciplined Survivor",
				source: [["SRD24", 52], ["PHB24", 103]],
				minlevel: 14,
				saves: ["Str", "Dex", "Con", "Int", "Wis", "Cha"],
				savetxt: { text: ["**Failed Save**. 1 FP to reroll"] },
				"disciplined survivor": {
					name: "Disciplined Survivor",
					extraname: "Monk 14",
					source: [["SRD24", 51], ["PHB24", 103]],
					description: desc("When I fail a save, I can expend 1 Focus Point to reroll it once. I'm proficient in all saves."),
					additional: "1 Focus Point",
				},
				autoSelectExtrachoices: [{ extrachoice: "disciplined survivor" }],
			},
			"perfect focus": {
				name: "Perfect Focus",
				source: [["SRD24", 52], ["PHB24", 103]],
				minlevel: 15,
				description: desc("When I roll Initiative and I have less than 4 Focus Points, I regain them until I have 4."),
			},
			"superior defense": {
				name: "Superior Defense",
				source: [["SRD24", 52], ["PHB24", 103]],
				minlevel: 18,
				dmgres: ["3FP: all -Force"],
				"superior defense": {
					name: "Superior Defense",
					extraname: "Monk 18",
					source: [["SRD24", 52], ["PHB24", 103]],
					description: desc("At the start of my turn, I can expend 3 Focus Points to gain Resistance to all types of damage except Force damage for 1 minute, or until I'm Incapacitated."),
					additional: "3 Focus Points",
				},
				autoSelectExtrachoices: [{ extrachoice: "superior defense" }],
			},
			"body and mind": {
				name: "Body and Mind",
				source: [["SRD24", 52], ["PHB24", 103]],
				minlevel: 20,
				description: " [+4 Dexterity and +4 Wisdom, up to max 25]",
				scores: [0, 4, 0, 0, 4, 0],
				scoresMaxLimited: [0, 25, 0, 0, 25, 0],
			},
		},
	},

	"paladin": {
		regExpSearch: /^((?=.*paladin)|((?=.*(exalted|sacred|holy|divine))(?=.*(knight|warrior|warlord|trooper))))(?!.*(monk|fighter|barbarian|ranger)).*$/i,
		name: "Paladin",
		source: [["SRD24", 53], ["PHB24", 109]],
		primaryAbility: "Strength and Charisma",
		abilitySave: 6,
		prereqs: "Strength 13 and Charisma 13",
		improvements: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5],
		die: 10,
		saves: ["Wis", "Cha"],
		skillstxt: {
			primary: "Choose 2: Athletics, Insight, Intimidation, Medicine, Persuasion, or Religion.",
		},
		armorProfs: {
			primary: [true, true,  true, true],
			secondary: [true, true, false, true],
		},
		weaponProfs: {
			primary: [true,  true],
			secondary: [false, true],
		},
		startingEquipment: [{
			gold: 9,
			pack: "priest",
			equipright: [
				["Chain Mail", "", 55],
				["Shield", "", 6],
				["Longsword", "", 3],
				["Javelins", 6, 2],
				["Holy Symbol of my choice", "", ""],
			],
			equip1stPage: {
				armor: "Chain Mail",
				shield: "Shield",
				weapons: ["Longsword", "Javelin"],
				ammo: [["Javelins", 6]],
			},
		}, {
			gold: 150,
		}],
		subclasses: ["Paladin Subclass", ["paladin-devotion"]],
		subclassGainedLevel: 3,
		attacks: [1, 1, 1, 1, 2],
		spellcastingFactor: 2,
		spellcastingKnown: {
			spells: "list",
			prepared: [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15],
		},
		spellcastingFactorRoundupMulti: true,
		features: {
			"lay on hands": {
				name: "Lay on Hands",
				source: [["SRD24", 53], ["PHB24", 109]],
				minlevel: 1,
				description: levels.map(function (n) {
					var arr = [
						"As a Bonus Action, I can draw from my pool of healing to restore HP to a creature I touch.",
						"I can also expend 5 HP from the pool to remove the Poisoned condition from the creature.",
					];
					if (n >= 14) arr[1] = "I can also use the pool to remove the Poisoned, Blinded, Charmed, Deafened, Frightened, Paralyzed, or Stunned condition from the creature. This expends 5 HP per condition ended.";
					return desc(arr);
				}),
				usages: levels.map(function (n) { return (n * 5) + " HP pool, " + (typePF ? "renews" : "replenishes") + " after a "; }),
				recovery: "Long Rest",
				usagescalc: 'var lvl = classes.known.paladin ? classes.known.paladin.level : classes.totallevel; event.value = (lvl * 5) + " HP";',
				action: [["bonus action", ""]],
			},
			"spellcasting": {
				name: "Spellcasting",
				source: [["SRD24", 54], ["PHB24", 109]],
				minlevel: 1,
				description: desc("I can cast prepared Paladin spells, using Cha as spellcasting ability. I can use a Holy Symbol as Spellcasting Focus for them. I can change 1 prepared spell whenever I finish a Long Rest."),
				additional: levels.map(function (n, idx) {
					var spells = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15][idx];
					return spells + " spells to prepare";
				}),
			},
			"weapon mastery": {
				name: "Weapon Mastery",
				source: [["SRD24", 54], ["PHB24", 110]],
				minlevel: 1,
				description: desc("I gain mastery with two weapons and can change them whenever I finish a Long Rest."),
				additional: "2 Weapon Masteries",
				extraTimes: 2,
				extraname: "Weapon Mastery",
				choicesWeaponMasteries: true,
			},
			"fighting style": {
				name: "Fighting Style",
				source: [["SRD24", 54], ["PHB24", 110]],
				minlevel: 2,
				description: ' #[Select option with "Choose Feature"]#' + desc('Choose a Fighting Style Feat or Blessed Warrior using the "Choose Feature" button above.'),
				choices: ["Blessed Warrior"],
				"blessed warrior": {
					name: "Fighting Style: Blessed Warrior",
					source: [["SRD24", 54], ["PHB24", 110]],
					description: desc("I learn two Cleric cantrips. I can swap one of these cantrips whenever I gain a Paladin level."),
					spellcastingBonus: [{
						name: "Cleric cantrip",
						"class": ["cleric"],
						level: [0, 0],
						selection: ["guidance", "sacred flame"],
						times: 2,
					}],
				},
				choicesFightingStyles: true,
			},
			"paladin's smite": {
				name: "Paladin's Smite",
				source: [["SRD24", 54], ["PHB24", 110]],
				minlevel: 2,
				description: levels.map(function (n) {
					// Condense at level 20 to make room for capstone subclass feature
					return n < 20 ? desc("I always have *Divine Smite* prepared. Once per Long Rest I can cast it without" + (typePF ? " using" : "") + " a spell slot.") : " [*Divine Smite* always prepared, free cast 1/LR]";
				}),
				spellcastingBonus: [{
					name: "Paladin's Smite",
					spells: ["divine smite"],
					selection: ["divine smite"],
					firstCol: "oncelr+markedbox",
				}],
			},
			"channel divinity": {
				name: "Channel Divinity",
				source: [["SRD24", 54], ["PHB24", 110]],
				minlevel: 3,
				description: desc("I regain one CD use on a Short Rest. Effects use my Paladin spell save DC. See options below."),
				usages: [0, 0, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
				recovery: "Long Rest",
				additional: "regain 1/SR",
			},
			"divine sense": {
				name: "Divine Sense",
				source: [["SRD24", 55], ["PHB24", 111]],
				minlevel: 3,
				description: desc("As a Bonus Action, I can use 1 CD to detect, for 10 min or until Incapacitated, the location and type of Celestials, Fiends, Undead, and consecrated or desecrated places and objects."),
				additional: "1 Channel Divinity",
				action: [["bonus action", " (Channel Divinity)"]],
			},
			"subclassfeature3": {
				name: "Paladin Subclass",
				source: [["SRD24", 55], ["PHB24", 111]],
				minlevel: 3,
				description: desc('Choose a Paladin Subclass using the "Class" button/bookmark or type its name into the "Class" field.'),
			},
			"faithful steed": {
				name: "Faithful Steed",
				source: [["SRD24", 55], ["PHB24", 111]],
				minlevel: 5,
				description: levels.map(function (n) {
					// Condense at level 20 to make room for capstone subclass feature
					return n < 20 ? desc("I always have *Find Steed* prepared. Once per Long Rest I can cast it without " + (typePF ? "using " : "") + "a spell slot.") : " [*Find Steed* always prepared, free cast 1/LR]";
				}),
				spellcastingBonus: [{
					name: "Faithful Steed",
					spells: ["find steed"],
					selection: ["find steed"],
					firstCol: "oncelr+markedbox",
				}],
			},
			"aura of protection": {
				name: "Aura of Protection",
				source: [["SRD24", 55], ["PHB24", 111]],
				minlevel: 6,
				description: levels.map(function (n) {
					// Combine with Aura of Courage at level 20 to make room for capstone subclass feature
					return desc(n < 20 ?
						"While within my aura, my allies and I add my Charisma modifier to saves (min +1)." :
						"While in my aura, my allies and I add my Cha mod to saves and have Frightened Immunity."
					);
				}),
				additional: levels.map(function (n) {
					return n < 6 ? "" : (n < 18 ? 10 : 30) + "-ft aura; inactivate " + (typePF ? "if" : "when") + " Incapacitated";
				}),
				addMod: [{ type: "save", field: "all", mod: "max(Cha|1)", text: "I can add my Charisma modifier (minimum 1) to all my saving throws unless I'm Incapacitated." }],
			},
			"abjure foes": {
				name: "Abjure Foes",
				source: [["SRD24", 55], ["PHB24", 111]],
				minlevel: 9,
				description: desc("As a Magic action, I can use 1 CD and my Holy Symbol or weapon to have my Cha modifier creatures I can see within 60 ft make a " + (typePF ? "Wisdom" : "Wis") + " save or be Frightened for 1 min or until taking damage. Frightened creatures can do only one on their turn: move, action, or Bonus Action."),
				additional: "1 Channel Divinity",
				action: [["action", " (Channel Divinity)"]],
			},
			"aura of courage": {
				name: "Aura of Courage",
				source: [["SRD24", 55], ["PHB24", 111]],
				minlevel: 10,
				description: levels.map(function (n) {
					// Hide at level 20 to make room for capstone subclass feature
					return n < 20 ? desc("While within my Aura of Protection, my allies and I have Immunity to being Frightened.") : undefined;
				}),
				savetxt: { immune: ["Frightened"] },
			},
			"radiant strikes": {
				name: "Radiant Strikes",
				source: [["SRD24", 55], ["PHB24", 111]],
				minlevel: 11,
				description: desc("When I hit with a Melee weapon or Unarmed Strike attack, I deal +1d8 Radiant damage."),
				calcChanges: {
					atkAdd: [
						function (fields, v) {
							if (!v.isDC && (v.isMeleeWeapon || v.baseWeaponName === "unarmed strike")) {
								fields.Description += (fields.Description ? "; " : "") + "+1d8 Radiant damage";
								if (v.isThrownWeapon) fields.Description += " in melee";
							}
						},
						"When I hit a target with an attack roll using a Melee weapon or an Unarmed Strike, the target takes an extra 1d8 Radiant damage.",
					],
				},
			},
			"restoring touch": {
				name: "Restoring Touch",
				source: [["SRD24", 55], ["PHB24", 111]],
				minlevel: 14,
				description: levels.map(function (n) {
					// remove text at level 20 to make room for capstone subclass feature
					return n < 20 ? " [improves Lay on Hands conditions to cure]" : undefined;
				}),
			},
			"aura expansion": {
				name: "Aura Expansion",
				source: [["SRD24", 55], ["PHB24", 111]],
				minlevel: 18,
				description: levels.map(function (n) {
					// remove text at level 20 to make room for capstone subclass feature
					return n < 20 ? " [improves Aura of Protection to 30-ft]" : undefined;
				}),
			},
		},
	},

	"ranger": {
		regExpSearch: /^((?=.*(ranger|strider))|((?=.*(nature|natural))(?=.*(knight|warrior|warlord|trooper))))(?!.*(monk|fighter|barbarian|paladin)).*$/i,
		name: "Ranger",
		source: [["SRD24", 57], ["PHB24", 119]],
		primaryAbility: "Dexterity and Wisdom",
		abilitySave: 5,
		prereqs: "Dexterity 13 and Wisdom 13",
		improvements: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5],
		die: 10,
		saves: ["Str", "Dex"],
		skillstxt: {
			primary: "Choose 3: Animal Handling, Athletics, Insight, Investigation, Nature, Perception, Stealth, or Survival.",
			secondary: "Choose 1: Animal Handling, Athletics, Insight, Investigation, Nature, Perception, Stealth, or Survival.",
		},
		armorProfs: {
			primary: [true, true, false, true],
			secondary: [true, true, false, true],
		},
		weaponProfs: {
			primary: [true,  true],
			secondary: [false, true],
		},
		startingEquipment: [{
			gold: 7,
			pack: "explorer",
			equipright: [
				["Studded leather armor", "", 13],
				["Shortsword", "", 2],
				["Scimitar", "", 3],
				["Longbow", "", 2],
				["Quiver, with:", "", 2],
				["Arrows", 20, 0.05],
				["Sprig of mistletoe druidic focus", "", ""],
			],
			equip1stPage: {
				armor: "Studded Leather",
				weapons: ["Longbow", "Shortsword", "Scimitar (off-hand)"],
				ammo: [["Arrows", 20]],
			},
		}, {
			gold: 150,
		}],
		subclasses: ["Ranger Subclass", ["ranger-hunter"]],
		subclassGainedLevel: 3,
		attacks: [1, 1, 1, 1, 2],
		spellcastingFactor: 2,
		spellcastingKnown: {
			spells: "list",
			prepared: [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15],
		},
		spellcastingFactorRoundupMulti: true,
		features: {
			"_spellcasting": {
				name: "Spellcasting",
				source: [["SRD24", 57], ["PHB24", 119]],
				minlevel: 1,
				description: desc("I can cast prepared Ranger spells, using Wis as spellcasting ability. I can use a Druidic Focus as Spellcasting Focus for them. I can change 1 prepared spell whenever I finish a Long Rest."),
				additional: levels.map(function (n, idx) {
					var spells = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15][idx];
					return spells + " spells to prepare";
				}),
			},
			"favored enemy": {
				name: "Favored Enemy",
				source: [["SRD24", 58], ["PHB24", 119]],
				minlevel: 1,
				description: desc("I always have *Hunter's Mark* prepared. I can cast it without a spell slot several times per LR."),
				usages: ProficiencyBonusList, // Not linked to Prof Bonus, but same progression
				recovery: "Long Rest",
				spellcastingBonus: [{
					name: "Favored Enemy",
					spells: ["hunter's mark"],
					selection: ["hunter's mark"],
					firstCol: "oncelr+markedbox",
				}],
			},
			"weapon mastery": {
				name: "Weapon Mastery",
				source: [["SRD24", 58], ["PHB24", 120]],
				minlevel: 1,
				description: desc("I gain mastery with two weapons and can change them whenever I finish a Long Rest."),
				additional: "2 Weapon Masteries",
				extraTimes: 2,
				extraname: "Weapon Mastery",
				choicesWeaponMasteries: true,
			},
			"expertise": function () {
				var a = {
					name: "Deft Explorer",
					source: [["SRD24", 59], ["PHB24", 120]],
					minlevel: 2,
					description: levels.map(function (n) {
						return " [2 languages; Expertise in " + (n < 9 ? "1 skill]" : "3 skills]");
					}),
					skillstxt: "Expertise with any one skill proficiency, and two more at 9th level.",
					languageProfs: [2],
					extraTimes: levels.map(function (n) { return n < 9 ? 1 : 3; }),
					extraname: "Expertise",
					extrachoices: ["Acrobatics", "Animal Handling", "Arcana", "Athletics", "Deception", "History", "Insight", "Intimidation", "Investigation", "Medicine", "Nature", "Perception", "Performance", "Persuasion", "Religion", "Sleight of Hand", "Stealth", "Survival"],
				}
				for (var i = 0; i < a.extrachoices.length; i++) {
					var skill = a.extrachoices[i];
					var attr = skill.toLowerCase();
					a[attr] = {
						name: skill,
						skills: [[skill, "only"]],
						prereqeval: function (v) {
							return v.skillProfsLC.indexOf(v.choice) === -1 ? false : v.skillExpertiseLC.indexOf(v.choice) === -1 ? true : "markButDisable";
						},
					}
				}
				return a;
			}(),
			"fighting style": {
				name: "Fighting Style",
				source: [["SRD24", 59], ["PHB24", 120]],
				minlevel: 2,
				description: ' #[Select option with "Choose Feature"]#' + desc('Choose a Fighting Style Feat or Druidic Warrior using the "Choose Feature" button above.'),
				choices: ["Druidic Warrior"],
				"druidic warrior": {
					name: "Fighting Style: Druidic Warrior",
					source: [["SRD24", 59], ["PHB24", 120]],
					description: desc("I learn two Druid cantrips. I can swap one of these cantrips whenever I gain a Ranger level."),
					spellcastingBonus: [{
						name: "Druid cantrip",
						"class": ["druid"],
						level: [0, 0],
						selection: ["guidance", "starry wisp"],
						times: 2,
					}],
				},
				choicesFightingStyles: true,
			},
			"subclassfeature3": {
				name: "Ranger Subclass",
				source: [["SRD24", 59], ["PHB24", 120]],
				minlevel: 3,
				description: desc('Choose a Ranger Subclass using the "Class" button/bookmark or type its name into the "Class" field.'),
			},
			"roving": {
				name: "Roving",
				source: [["SRD24", 59], ["PHB24", 121]],
				minlevel: 6,
				description: desc("I have a Climb " + (typePF ? "and" : "\x26") + " Swim speed equal to my Speed. I gain +10 ft Speed if not in Heavy armor."),
				speed: {
					walk: { spd: "+10",  enc: "" },
					climb: { spd: "walk", enc: "walk" },
					swim: { spd: "walk", enc: "walk" },
				},
			},
			// Expertise level 9 feature is part of Deft Explorer
			"tireless": {
				name: "Tireless",
				source: [["SRD24", 59], ["PHB24", 121]],
				minlevel: 10,
				description: levels.map(function (n) {
					return desc(
						n < 17 ?
							"As a Magic action, I can gain Temporary " + (typePF ? "Hit Points" : "HP") + " equal to 1d8 + my Wisdom modifier, which I can do my Wis " + (typePF ? "modifier" : "mod") + " times per Long Rest. A Short Rest reduces my Exhaustion level by 1." :
							"As a Magic action, I gain 1d8 + Wis mod Temp HP. Short Rests reduce my Exhaustion by 1."
					);
				}),
				usages: "Wisdom modifier per ",
				usagescalc: "event.value = Math.max(1, What('Wis Mod'));",
				recovery: "Long Rest",
				additional: "Temp HP",
			},
			"relentless hunter": {
				name: "Relentless Hunter",
				source: [["SRD24", 59], ["PHB24", 121]],
				minlevel: 13,
				description: desc("Taking damage can't break my concentration on Hunter's Mark."),
			},
			"nature's veil": {
				name: "Nature's Veil",
				source: [["SRD24", 59], ["PHB24", 121]],
				minlevel: 14,
				description: desc("As a Bonus Action, I can give myself the Invisible condition until the end of my next turn."),
				action: [["bonus action", ""]],
				usages: "Wisdom modifier per ",
				usagescalc: "event.value = Math.max(1, What('Wis Mod'));",
				recovery: "Long Rest",
			},
			"precise hunter": {
				name: "Precise Hunter",
				source: [["SRD24", 59], ["PHB24", 121]],
				minlevel: 17,
				description: " [Hunter's Mark gives me Advantage on attacks]",
				calcChanges: {
					spellAdd: [
						function (spellKey, spellObj, spName, isDuplicate) {
							if (spName === "ranger" && spellKey === "hunter's mark") {
								spellObj.description = spellObj.description.replace("Wis (Perc./Surv.)", "atk/Perc./Surv.");
								spellObj.descriptionShorter = spellObj.descriptionShorter.replace("Wis (Perc./Surv.)", "atk/Perc./Surv.");
							}
						},
						"Hunter's Mark also grants me advantage on my attack rolls against the creature marked by it.",
					],
				},
			},
			"feral senses": {
				name: "Feral Senses",
				source: [["SRD24", 59], ["PHB24", 121]],
				minlevel: 18,
				description: " [I gain Blindsight 30 ft]",
				vision: [["Blindsight", 30]],
			},
			"foe slayer": {
				name: "Foe Slayer",
				source: [["SRD24", 59], ["PHB24", 121]],
				minlevel: 20,
				description: " [Hunter's Mark damage die is now d10]",
				calcChanges: {
					spellAdd: [
						function (spellKey, spellObj, spName, isDuplicate) {
							if (spName === "ranger" && spellKey === "hunter's mark") {
								spellObj.description = spellObj.description.replace("1d6", "1d10");
								spellObj.descriptionShorter = spellObj.descriptionShorter.replace("1d6", "1d10");
							}
						},
						"The damage die of my Hunter's Mark is a d10 rather than a d6.",
					],
				},
			},
		},
	},

	"rogue": {
		regExpSearch: /rogue|miscreant/i,
		name: "Rogue",
		source: [["SRD24", 61], ["PHB24", 129]],
		primaryAbility: "Dexterity",
		abilitySave: 2,
		prereqs: "Dexterity 13",
		improvements: [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 4, 4, 5, 5, 5, 6, 6],
		die: 8,
		saves: ["Int", "Dex"],
		skillstxt: {
			primary: "Choose 4: Acrobatics, Athletics, Deception, Insight, Intimidation, Investigation, Perception, Persuasion, Sleight of Hand, or Stealth.",
			secondary: "Choose 1: Acrobatics, Athletics, Deception, Insight, Intimidation, Investigation, Perception, Persuasion, Sleight of Hand, or Stealth.",
		},
		toolProfs: {
			primary: [["Thieves' Tools", "Dex"]],
			secondary: [["Thieves' Tools", "Dex"]],
		},
		armorProfs: {
			primary: [true, false, false, false],
			secondary: [true, false, false, false],
		},
		weaponProfs: {
			primary: [true, false, ["Finesse/Light Martial Weapons"]],
		},
		startingEquipment: [{
			gold: 8,
			pack: "burglar",
			equipleft: [
				["Thieves' tools", "", 1],
			],
			equipright: [
				["Leather armor", "", 10],
				["Shortsword", "", 2],
				["Dagger", 2, 1],
				["Shortbow", "", 2],
				["Quiver, with:", "", 2],
				["Arrows", 20, 0.05],
			],
			equip1stPage: {
				armor: "Leather",
				weapons: ["Shortbow", "Shortsword", "Dagger (off-hand)"],
				ammo: [["Daggers", 2]],
			},
		}, {
			gold: 100,
		}],
		subclasses: ["Rogue Subclass", ["rogue-thief"]],
		subclassGainedLevel: 3,
		features: {
			"expertise": function () {
				var a = {
					name: "Expertise",
					source: [["SRD24", 61], ["PHB24", 129]],
					minlevel: 1,
					description: levels.map(function (n) {
						return " [in " + (n < 6 ? 2 : 4) + " skills I'm proficient with]";
					}),
					skillstxt: "Expertise with any two skill proficiencies, and two more at 6th level.",
					extraTimes: levels.map(function (n) { return n < 6 ? 2 : 4; }),
					extraname: "Expertise",
					extrachoices: ["Acrobatics", "Animal Handling", "Arcana", "Athletics", "Deception", "History", "Insight", "Intimidation", "Investigation", "Medicine", "Nature", "Perception", "Performance", "Persuasion", "Religion", "Sleight of Hand", "Stealth", "Survival"],
				}
				for (var i = 0; i < a.extrachoices.length; i++) {
					var skill = a.extrachoices[i];
					var attr = skill.toLowerCase();
					a[attr] = {
						name: skill,
						skills: [[skill, "only"]],
						prereqeval: function (v) {
							return v.skillProfsLC.indexOf(v.choice) === -1 ? false : v.skillExpertiseLC.indexOf(v.choice) === -1 ? true : "markButDisable";
						},
					}
				}
				return a;
			}(),
			"sneak attack": {
				name: "Sneak Attack",
				source: [["SRD24", 61], ["PHB24", 129]],
				minlevel: 1,
				description: desc("Once per turn, I can deal extra damage with a Finesse or Ranged weapon attack if I have Adv" + (typePF ? "antage" : "") + " or if a non-Incapacitated ally is within 5 ft of the target and I don't have Disadv."),
				additional: levels.map(function (n) { return Math.ceil(n / 2) + "d6"; }),
				calcChanges: {
					atkAdd: [
						function (fields, v) {
							if (classes.known.rogue && classes.known.rogue.level && !v.isSpell && !v.isDC && (v.isRangedWeapon || /\bfinesse\b/i.test(fields.Description))) {
								v.sneakAtk = Math.ceil(classes.known.rogue.level / 2);
								fields.Description += (fields.Description ? "; " : "") + "Sneak Attack " + v.sneakAtk + "d6";
							};
						},
						"Once per turn, when I attack with a Ranged or Finesse weapon while I have Advantage or an ally that is not Incapacitated is within 5 ft of the target, I can add my Sneak Attack damage to the attack.",
						700,
					],
				},
			},
			"thieves cant": {
				name: "Thieves' Cant",
				source: [["SRD24", 62], ["PHB24", 129]],
				minlevel: 1,
				description: desc("I know Thieves' Cant so I can convey messages inconspicuously, and one other language."),
				languageProfs: ["Thieves' Cant", ["from Rogue", 1]],
				calcChanges: {
					atkAdd: [ // Mark light and finesse martial weapons as proficient if Rogue is the primary class
						function (fields, v) {
							if (classes.primary === "rogue" && !fields.Proficiency && /martial/i.test(v.theWea.type) && /\b(finesse|light)\b/i.test(fields.Description)) {
								fields.Proficiency = true;
							};
						},
						"",
						10,
					],
				},
			},
			"weapon mastery": {
				name: "Weapon Mastery",
				source: [["SRD24", 62], ["PHB24", 130]],
				minlevel: 1,
				description: desc("I gain mastery with two weapons and can change them whenever I finish a Long Rest."),
				additional: "2 Weapon Masteries",
				extraTimes: 2,
				extraname: "Weapon Mastery",
				choicesWeaponMasteries: true,
			},
			"cunning action": {
				name: "Cunning Action",
				source: [["SRD24", 62], ["PHB24", 130]],
				minlevel: 2,
				description: desc("As a Bonus Action on my turn, I can take the Dash, Disengage, or Hide action."),
				action: [["bonus action", "Dash / Disengage / Hide"]],
			},
			"steady aim": {
				name: "Steady Aim",
				source: [["SRD24", 62], ["PHB24", 130]],
				minlevel: 3,
				description: desc("As a Bonus Action if I have not moved during my turn, I can give myself Advantage on my next attack roll this turn. After I use this, my Speed becomes 0 until the end of the turn."),
				action: [["bonus action", ""]],
			},
			"subclassfeature3": {
				name: "Rogue Subclass",
				source: [["SRD24", 62], ["PHB24", 130]],
				minlevel: 3,
				description: desc('Choose a Rogue Subclass using the "Class" button/bookmark or type its name into the "Class" field.'),
			},
			"cunning strike": {
				name: "Cunning Strike",
				source: [["SRD24", 63], ["PHB24", 130]],
				minlevel: 5,
				description: desc("When I deal Sneak Attack damage, I can add a Cunning Strike effect by forgoing a number of Sneak Attack damage dice. The effect occurs immediately after the damage is dealt."),
				additional: levels.map(function (n) { // includes Improved Cunning Strike
					return n < 5 ? "" : "max " + (n < 11 ? 1 : 2) + " effect" + (n < 11 ? "" : "s") + " per Sneak Attack";
				}),
				extraname: "Cunning Strike",
				"poison": {
					name: "Poison",
					source: [["SRD24", 63], ["PHB24", 130]],
					description: desc("If I have a Poisoner's Kit on my person, I can add a toxin to my strike. The target must make a Con save or be Poisoned for 1 min. It can repeat the save at the end of each of its turns."),
					additional: "1d6 cost; Poisoner's Kit required",
				},
				"trip": {
					name: "Trip",
					source: [["SRD24", 63], ["PHB24", 130]],
					description: desc("If the target is Large or smaller, it must make a Dexterity save or fall Prone."),
					additional: "1d6 cost",
				},
				"withdraw": {
					name: "Withdraw",
					source: [["SRD24", 63], ["PHB24", 131]],
					description: desc("I move up to half my Speed without provoking Opportunity Attacks."),
					additional: "1d6 cost",
				},
				autoSelectExtrachoices: [{
					extrachoice: "poison",
				}, {
					extrachoice: "trip",
				}, {
					extrachoice: "withdraw",
				}],
			},
			"uncanny dodge": {
				name: "Uncanny Dodge",
				source: [["SRD24", 63], ["PHB24", 131]],
				minlevel: 5,
				description: desc("As a Reaction when I'm hit by an attack from a source I can see, I can halve the damage."),
				action: [["reaction", ""]],
			},
			"evasion": {
				name: "Evasion",
				source: [["SRD24", 63], ["PHB24", 131]],
				minlevel: 7,
				description: " [if not Incapacitated]" + desc("When I make a Dex save to halve damage, I instead take none if I succeed and half if I fail."),
				savetxt: { text: ["**Dex Save for Half**. *Failure:* half dmg, *Success:* no dmg"] },
			},
			"reliable talent": {
				name: "Reliable Talent",
				source: [["SRD24", 63], ["PHB24", 131]],
				minlevel: 7,
				description: desc("I treat a roll of 9 or lower as a 10 for ability checks I make using a skill or tool proficiency."),
			},
			"devious strikes": {
				name: "Devious Strikes",
				source: [["SRD24", 63], ["PHB24", 131]],
				minlevel: 14,
				description: " [more Cunning Strike options]", // make undefined at level 20? If so, revise Soulknife
				extraname: "Cunning Strike",
				"daze": {
					name: "Daze",
					source: [["SRD24", 63], ["PHB24", 131]],
					description: desc("The target must make a Constitution save or on its next turn it can do only one of the following: move, take an action, or take a Bonus Action."),
					additional: "2d6 cost",
				},
				"knock out": {
					name: "Knock Out",
					source: [["SRD24", 63], ["PHB24", 131]],
					description: desc("The target must make a Constitution save or be knocked Unconscious for 1 minute or until it takes any damage. It can repeat the save at the end of each of its turns to end the effect."),
					additional: "6d6 cost",
				},
				"obscure": {
					name: "Obscure",
					source: [["SRD24", 63], ["PHB24", 131]],
					description: desc("The target must make a Dexterity save or be Blinded until the end of its next turn."),
					additional: "3d6 cost",
				},
				autoSelectExtrachoices: [{
					extrachoice: "daze",
				}, {
					extrachoice: "knock out",
				}, {
					extrachoice: "obscure",
				}],
			},
			"slippery mind": {
				name: "Slippery Mind",
				source: [["SRD24", 63], ["PHB24", 131]],
				minlevel: 15,
				description: " [Wisdom and Charisma save proficiency]",
				saves: ["Wis", "Cha"],
			},
			"elusive": {
				name: "Elusive",
				source: [["SRD24", 63], ["PHB24", 131]],
				minlevel: 18,
				description: desc("No attack roll can have Advantage against me unless I'm Incapacitated."),
			},
			"stroke of luck": {
				name: "Stroke of Luck",
				source: [["SRD24", 63], ["PHB24", 131]],
				minlevel: 20,
				description: desc("If I fail a D20 Test, I can turn the roll into a 20."),
				recovery: "Short Rest",
				usages: 1,
			},
		},
	},

	"sorcerer": {
		regExpSearch: /sorcerer/i,
		name: "Sorcerer",
		source: [["SRD24", 64], ["PHB24", 139]],
		primaryAbility: "Charisma",
		abilitySave: 6,
		prereqs: "Charisma 13",
		improvements: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5],
		die: 6,
		saves: ["Con", "Cha"],
		skillstxt: {
			primary: "Choose 2: Arcana, Deception, Insight, Intimidation, Persuasion, or Religion.",
		},
		weaponProfs: {
			primary: [true, false],
		},
		startingEquipment: [{
			gold: 28,
			pack: "dungeoneer",
			equipright: [
				["Spear", "", 3],
				["Daggers", 2, 1],
				["Crystal arcane focus", "", 1],
			],
			equip1stPage: {
				weapons: ["Spear", "Dagger"],
			},
		}, {
			gold: 50,
		}],
		subclasses: ["Sorcerer Subclass", ["sorcerer-draconic"]],
		subclassGainedLevel: 3,
		spellcastingFactor: 1,
		spellcastingKnown: {
			cantrips: [4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6],
			spells: [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
		},
		features: {
			"_spellcasting": {
				name: "Spellcasting",
				source: [["SRD24", 64], ["PHB24", 139]],
				minlevel: 1,
				description: desc("I can cast Sorcerer cantrips/spells I know, using Cha as spellcasting ability. I can use Arcane Focus as Spellcasting Focus for them. I can swap 1 cantrip and 1 spell when I gain a level."),
				additional: levels.map(function (n, idx) {
					var cantrips = [4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6][idx];
					var spells = [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22][idx];
					return cantrips + " cantrips \x26 " + spells + " spells known";
				}),
			},
			"innate sorcery": {
				name: "Innate Sorcery",
				source: [["SRD24", 65], ["PHB24", 140]],
				minlevel: 1,
				description: levels.map(function (n) {
					var arr = [
						"As a Bonus Action, I can gain the following benefits for 1 minute.",
						" \u2022 The spell save DC of my Sorcerer spells increases by 1.",
						" \u2022 I have Advantage on spell attack rolls of my Sorcerer spells.",
					];
					if (n >= 7) arr.push(" \u2022 I can use up to two of my Metamagic options on each spell I cast (from level 7)."); // Sorcery Incarnate
					if (n >= 20) arr.push(" \u2022 I can use one Metamagic option on each of my turns without spending SP (from level 20)."); // Arcane Apotheosis
					if (n >= 7) arr.push("If I have no uses of this left, I can use it by spending 2 SP when I take the Bonus Action."); // Sorcery Incarnate
					return desc(arr);
				}),
				usages: 2,
				recovery: "Long Rest",
				altResource: levels.map(function (n) {
					return n < 7 ? "" : "2 SP";
				}),
				action: [["bonus action", ""]],
			},
			"font of magic": {
				name: "Font of Magic",
				source: [["SRD24", 66], ["PHB24", 140]],
				minlevel: 2,
				description: levels.map(function (n) {
					var txt = "I have Sorcery Points (SP) which I can use to create magical effects. I can expend a spell slot to regain SP equal to the slot's level (no action). As a Bonus Action, I can spend SP to create a spell slot at the rate below. This new spell slot lasts until I finish a Long Rest.";
					var joiner = typePF ? "-level = " : "\u2012level = ";
					var arr = ["1st" + joiner + "2 SP"];
					if (n >= 3) arr.push("2nd" + joiner + "3 SP");
					if (n >= 5) arr.push("3rd" + joiner + "5 SP");
					if (n >= 7) arr.push("4th" + joiner + "6 SP");
					if (n >= 9) arr.push("5th" + joiner + "7 SP");
					return desc([txt, " **" + arr.join(" | ") + "**"]);
				}),
				usages: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
				recovery: "Long Rest",
				action: [["bonus action", "Font of Magic (SP to spell slot)"]],
				additional: "Sorcery Points",
				limfeaname: "Sorcery Points",
			},
			"metamagic": {
				name: "Metamagic",
				source: [["SRD24", 66], ["PHB24", 141]],
				minlevel: 2,
				description: desc('I can use Metamagic options I know to modify spells I cast. I can only use one Metamagic option on a spell unless noted otherwise. Whenever I gain a Sorcerer level, I can replace a Metamagic option with another. Use the "Choose Feature" button above to select them.'),
				additional: levels.map(function (n) {
					return n < 3 ? "" : (n < 10 ? 2 : n < 17 ? 4 : 6) + " known options";
				}),
				extraname: "Metamagic Option",
				extrachoices: ["Careful Spell", "Distant Spell", "Empowered Spell", "Extended Spell", "Heightened Spell", "Quickened Spell", "Seeking Spell", "Subtle Spell", "Transmuted Spell", "Twinned Spell"],
				extraTimes: levels.map(function (n) {
					return n < 3 ? 0 : n < 10 ? 2 : n < 17 ? 4 : 6;
				}),
				"careful spell": {
					name: "Careful Spell",
					source: [["SRD24", 66], ["PHB24", 141]],
					description: desc("When I cast a spell that requires a save, I can spend 1 SP to choose my Cha mod of creatures to automatically succeed on their save and take no damage if they would normally take half."),
					additional: "1 Sorcery Point",
				},
				"distant spell": {
					name: "Distant Spell",
					source: [["SRD24", 67], ["PHB24", 141]],
					description: desc("When I cast a spell, I can spend 1 SP to double its range or change its Touch range to 30 ft."),
					additional: "1 Sorcery Point",
				},
				"empowered spell": {
					name: "Empowered Spell",
					source: [["SRD24", 67], ["PHB24", 142]],
					description: desc("When I roll damage for a spell, I can spend 1 SP to reroll my Cha mod of damage dice, but must use the new rolls. I can use Empower even if I used another Metamagic during its casting."),
					additional: "1 Sorcery Point",
				},
				"extended spell": {
					name: "Extended Spell",
					source: [["SRD24", 67], ["PHB24", 142]],
					description: desc("When I cast a spell with a duration of at least 1 min, I can spend 1 SP to double its duration (to max 24 hours) and to have Advantage on saves to maintain my Concentration on it."),
					additional: "1 Sorcery Point",
				},
				"heightened spell": {
					name: "Heightened Spell",
					source: [["SRD24", 67], ["PHB24", 142]],
					description: desc("When I cast a spell with a save, I can spend 2 SP to give one target Disadvantage on its saves."),
					additional: "2 Sorcery Points",
				},
				"quickened spell": {
					name: "Quickened Spell",
					source: [["SRD24", 67], ["PHB24", 142]],
					description: desc("I can spend 2 SP to change the casting time of a spell from an action to a Bonus Action. If I do so, I can't cast a level 1+ spell on the same turn besides the modified spell."),
					additional: "2 Sorcery Points",
				},
				"seeking spell": {
					name: "Seeking Spell",
					source: [["SRD24", 67], ["PHB24", 142]],
					description: desc("When I miss an attack roll for a spell, I can spend 1 SP to reroll the d20, but must use the new roll. I can use Seeking Spell even if I used another Metamagic during its casting."),
					additional: "1 Sorcery Point",
				},
				"subtle spell": {
					name: "Subtle Spell",
					source: [["SRD24", 67], ["PHB24", 142]],
					description: desc("When I cast a spell, I can spend 1 SP to cast it without any Verbal, Somatic, or Material components, except Material components that are consumed or have a cost specified."),
					additional: "1 Sorcery Point",
				},
				"transmuted spell": {
					name: "Transmuted Spell",
					source: [["SRD24", 67], ["PHB24", 142]],
					description: desc("When I cast a spell that deals Acid, Cold, Fire, Lightning, Poison, or Thunder damage, I can spend 1 SP to change that damage type to one of the other listed types."),
					additional: "1 Sorcery Point",
				},
				"twinned spell": {
					name: "Twinned Spell",
					source: [["SRD24", 67], ["PHB24", 142]],
					description: desc("When I cast a spell that can be cast with a higher level spell slot to target an additional creature, I can spend 1 SP to increase the spell's effective level by 1."),
					additional: "1 Sorcery Point",
				},
			},
			"subclassfeature3": {
				name: "Sorcerer Subclass",
				source: [["SRD24", 66], ["PHB24", 141]],
				minlevel: 3,
				description: desc('Choose a Sorcerer Subclass using the "Class" button/bookmark or type its name into the "Class" field.'),
			},
			"sorcerous restoration": {
				name: "Sorcerous Restoration",
				source: [["SRD24", 66], ["PHB24", 141]],
				minlevel: 5,
				description: desc("When I finish a Short Rest, I can regain expended Sorcery Points equal to half my level."),
				usages: 1,
				recovery: "Long Rest",
				aditional: levels.map(function (n) {
					return n < 5 ? "" : Math.floor(n / 2) + " SP";
				}),
			},
			"sorcery incarnate": {
				name: "Sorcery Incarnate",
				source: [["SRD24", 66], ["PHB24", 141]],
				minlevel: 7,
				description: " [improves Innate Sorcery]",
			},
			"arcane apotheosis": {
				name: "Arcane Apotheosis",
				source: [["SRD24", 66], ["PHB24", 141]],
				minlevel: 20,
				description: " [improves Innate Sorcery]",
			},
		},
	},

	"warlock": {
		regExpSearch: /warlock/i,
		name: "Warlock",
		source: [["SRD24", 70], ["PHB24", 153]],
		primaryAbility: "Charisma",
		abilitySave: 6,
		prereqs: "Charisma 13",
		improvements: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5],
		die: 8,
		saves: ["Wis", "Cha"],
		skillstxt: {
			primary: "Choose 2: Arcana, Deception, History, Intimidation, Investigation, Nature, or Religion.",
		},
		armorProfs: {
			primary: [true, false, false, false],
			secondary: [true, false, false, false],
		},
		weaponProfs: {
			primary: [true, false],
		},
		startingEquipment: [{
			gold: 15,
			pack: "scholar",
			equipleft: [
				["Book (occult lore)", "", 5],
			],
			equipright: [
				["Leather armor", "", 10],
				["Sickle", "", 2],
				["Dagger", 2, 1],
				["Orb arcane focus", "", 3],
			],
			equip1stPage: {
				armor: "Leather",
				weapons: ["Dagger", "Sickle"],
			},
		}, {
			gold: 100,
		}],
		subclasses: ["Warlock Subclass", ["warlock-fiend"]],
		subclassGainedLevel: 3,
		spellcastingFactor: "warlock1",
		spellcastingKnown: {
			cantrips: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
			spells: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
		},
		spellcastingList: {
			"class": "warlock",
			level: [0, 5],
		},
		features: {
			"eldritch invocations": {
				name: "Eldritch Invocations",
				source: [["SRD24", 70], ["PHB24", 153]],
				minlevel: 1,
				description: desc("Select invocations using the \"Choose Feature\" button above. Whenever I gain a Warlock level, I can replace one invocation with another, if it isn't a prerequisite for any invocations I have."),
				additional: levels.map(function (n) {
					var nmbr = n < 2 ? 1 : n < 5 ? 3 : n < 7 ? 5 : n < 9 ? 6 : n < 12 ? 7 : n < 15 ? 8 : n < 18 ? 9 : 10;
					return nmbr + " invocation" + (nmbr > 1 ? "s" : "") + " known";
				}),
				extraname: "Eldritch Invocation",
				extrachoices: [
					// no prerequisites
					"Armor of Shadows",
					"Eldritch Mind",
					// level 2+
					"Devil's Sight",
					"Fiendish Vigor",
					"Mask of Many Faces",
					"Misty Visions",
					"Otherworldly Leap",
					// level 5+
					"Ascendant Step",
					"Gaze of Two Minds",
					"Gift of the Depths",
					"Master of Myriad Forms",
					"One with Shadows",
					// level 7+
					"Whispers of the Grave",
					// level 9+
					"Visions of Distant Realms",
					// level 15+
					"Witch Sight",
					// Pact of the Blade tree
					"Pact of the Blade",
					"Devouring Blade (req: lvl 12+, Thirsting Blade)",
					"Eldritch Smite (req: lvl 5+, Pact of the Blade)",
					"Lifedrinker (req: lvl 9+, Pact of the Blade)",
					"Thirsting Blade (req: lvl 5+, Pact of the Blade)",
					// Pact of the Chain tree
					"Pact of the Chain",
					"Investment of the Chain Master (req: lvl 5+, Pact of the Chain)",
					// Pact of the Tome tree
					"Pact of the Tome",
					"Gift of the Protectors (req: lvl 9+, Pact of the Tome)",
				],
				extraTimes: levels.map(function (n) {
					return n < 2 ? 1 : n < 5 ? 3 : n < 7 ? 5 : n < 9 ? 6 : n < 12 ? 7 : n < 15 ? 8 : n < 18 ? 9 : 10;
				}),
				// no prerequisites
				"armor of shadows": {
					name: "Armor of Shadows",
					source: [["SRD24", 72], ["PHB24", 155]],
					submenu: "[Warlock level  0+]",
					description: desc("I can cast *Mage Armor* on myself without expending a spell slot."),
					spellcastingBonus: [{
						name: "Armor of Shadows",
						spells: ["mage armor"],
						selection: ["mage armor"],
						firstCol: "atwill",
					}],
					spellChanges: {
						"mage armor": {
							range: "Self",
							description: "If I'm not wearing armor, I gain AC 13 + Dex modifier for the duration; spell ends if I don armor",
							changes: "With the Armor of Shadows invocation I can cast *Mage Armor* without expending a spell slot, but only on myself.",
						},
					},
				},
				"eldritch mind": {
					name: "Eldritch Mind",
					source: [["SRD24", 72], ["PHB24", 155]],
					submenu: "[Warlock level  0+]",
					description: desc("I have Advantage on Constitution saving throws to maintain Concentration."),
				},
				// level 2+
				"devil's sight": {
					name: "Devil's Sight",
					source: [["SRD24", 72], ["PHB24", 155]],
					minlevel: 2,
					submenu: "[Warlock level  2+]",
					description: desc("I can see normally in Dim Light and Darkness, both magical and nonmagical, out to 120 ft."),
					vision: [["Devil's Sight", 120]],
				},
				"fiendish vigor": {
					name: "Fiendish Vigor",
					source: [["SRD24", 73], ["PHB24", 155]],
					minlevel: 2,
					submenu: "[Warlock level  2+]",
					description: desc("I can cast *False Life* on myself without expending a spell slot to gain its max (12) Temp HP."),
					spellcastingBonus: [{
						name: "Fiendish Vigor",
						spells: ["false life"],
						selection: ["false life"],
						firstCol: "atwill",
					}],
					spellChanges: {
						"false life": {
							description: "I gain 12 Temporary Hit Points",
							changes: "With the Fiendish Vigor invocation I can cast *False Life* without expending a spell slot and I don't roll the dice for the Temporary Hit Points; I automatically get the highest number.",
						},
					},
				},
				"mask of many faces": {
					name: "Mask of Many Faces",
					source: [["SRD24", 73], ["PHB24", 156]],
					minlevel: 2,
					submenu: "[Warlock level  2+]",
					description: desc("I can cast *Disguise Self* without expending a spell slot."),
					spellcastingBonus: [{
						name: "Mask of Many Faces",
						spells: ["disguise self"],
						selection: ["disguise self"],
						firstCol: "atwill",
					}],
				},
				"misty visions": {
					name: "Misty Visions",
					source: [["SRD24", 74], ["PHB24", 156]],
					minlevel: 2,
					submenu: "[Warlock level  2+]",
					description: desc("I can cast *Silent Image* without expending a spell slot."),
					spellcastingBonus: [{
						name: "Misty Visions",
						spells: ["silent image"],
						selection: ["silent image"],
						firstCol: "atwill",
					}],
				},
				"otherworldly leap": {
					name: "Otherworldly Leap",
					source: [["SRD24", 74], ["PHB24", 156]],
					minlevel: 2,
					submenu: "[Warlock level  2+]",
					description: desc("I can cast *Jump* on myself without expending a spell slot."),
					spellcastingBonus: [{
						name: "Otherworldly Leap",
						spells: ["jump"],
						selection: ["jump"],
						firstCol: "atwill",
					}],
					spellChanges: {
						"jump": {
							range: "Self",
							description: "Once per turn, I can spend 10 ft movement to jump 30 ft",
							changes: "With the Otherworldly Leap invocation I can cast *Jump* without expending a spell slot, but only on myself.",
						},
					},
				},
				// level 5+
				"ascendant step": {
					name: "Ascendant Step",
					source: [["SRD24", 72], ["PHB24", 155]],
					minlevel: 5,
					submenu: "[Warlock level  5+]",
					description: desc("I can cast *Levitate* on myself without expending a spell slot."),
					spellcastingBonus: [{
						name: "Ascendant Step",
						spells: ["levitate"],
						selection: ["levitate"],
						firstCol: "atwill",
					}],
					spellChanges: {
						"levitate": {
							range: "Self",
							description: "I rise vertically, up to 20 ft; as part of my move, I can move up/down up to 20 ft; spell end: float down",
							changes: "With the Ascendant Step invocation I can cast *Levitate* without expending a spell slot, but only on myself.",
						},
					},
				},
				"gaze of two minds": {
					name: "Gaze of Two Minds",
					source: [["SRD24", 73], ["PHB24", 156]],
					minlevel: 5,
					submenu: "[Warlock level  5+]",
					description: desc([
						"As a Bonus Action, I can touch a willing creature and perceive through its senses until the end of my next turn. I can use a Bonus Action on subsequent turns to extend the duration.",
						"While perceiving through the other creature's senses, I benefit from any special senses it has, and I can cast spells as if I were in its space if we are within 60 ft of each other.",
					]),
					action: [["bonus action", ""]],
				},
				"gift of the depths": {
					name: "Gift of the Depths",
					source: [["SRD24", 73], ["PHB24", 156]],
					minlevel: 5,
					submenu: "[Warlock level  5+]",
					description: desc("I can breathe underwater and I have a Swim Speed equal to my Speed. Once per Long Rest, I can cast *Water Breathing* without expending a spell slot."),
					speed: { swim: { spd: "walk", enc: "walk" } },
					spellcastingBonus: [{
						name: "Gift of the Depths",
						spells: ["water breathing"],
						selection: ["water breathing"],
						firstCol: "oncelr",
					}],
				},
				"master of myriad forms": {
					name: "Master of Myriad Forms",
					source: [["SRD24", 73], ["PHB24", 156]],
					minlevel: 5,
					submenu: "[Warlock level  5+]",
					description: desc("I can cast *Alter Self* without expending a spell slot."),
					spellcastingBonus: [{
						name: "Mask of Myriad Forms",
						spells: ["alter self"],
						selection: ["alter self"],
						firstCol: "atwill",
					}],
				},
				"one with shadows": {
					name: "One with Shadows",
					source: [["SRD24", 74], ["PHB24", 156]],
					minlevel: 5,
					submenu: "[Warlock level  5+]",
					description: desc("While I'm in Dim Light or Darkness, I can cast *Invisibility* on myself without using a spell slot."),
					spellcastingBonus: [{
						name: "One with Shadows",
						spells: ["invisibility"],
						selection: ["invisibility"],
						firstCol: "atwill",
					}],
					spellChanges: {
						"invisibility": {
							range: "Self",
							description: "Can cast if in dim light or darkness; I become Invisible; attacking, casting, or dealing damage ends it",
							changes: "With the One with Shadows invocation I can cast *Invisibility* without expending a spell slot, but only on myself while I'm in an area of Dim Light or Darkness.",
						},
					},
				},
				// level 7+
				"whispers of the grave": {
					name: "Whispers of the Grave",
					source: [["SRD24", 74], ["PHB24", 157]],
					minlevel: 7,
					submenu: "[Warlock level  7+]",
					description: desc("I can cast *Speak with Dead* without expending a spell slot."),
					spellcastingBonus: [{
						name: "Whispers of the Grave",
						spells: ["speak with dead"],
						selection: ["speak with dead"],
						firstCol: "atwill",
					}],
				},
				// level 9+
				"visions of distant realms": {
					name: "Visions of Distant Realms",
					source: [["SRD24", 74], ["PHB24", 157]],
					minlevel: 9,
					submenu: "[Warlock level  9+]",
					description: desc("I can cast *Arcane Eye* without expending a spell slot."),
					spellcastingBonus: [{
						name: "Visions of Distant Realms",
						spells: ["arcane eye"],
						selection: ["arcane eye"],
						firstCol: "atwill",
					}],
				},
				// level 15+
				"witch sight": {
					name: "Witch Sight",
					source: [["SRD24", 74], ["PHB24", 157]],
					minlevel: 15,
					submenu: "[Warlock level 15+]",
					description: " [Truesight 30 ft]",
					vision: [["Truesight", 30]],
				},
				// Pact of the Blade tree
				"pact of the blade": {
					name: "Pact of the Blade",
					submenu: ["[Warlock level  0+]", "[improves Pact of the Blade]"],
					source: [["SRD24", 74], ["PHB24", 156]],
					description: desc([
						"As a Bonus Action, I can bond with a magical weapon I touch, or conjure a pact weapon, a Melee weapon of my choice. I have proficiency with it and can use it as a Spellcasting Focus.",
						"Whenever I attack with it, I can use Charisma instead of Strength or Dexterity with it, and I can cause it to deal Necrotic, Psychic or Radiant damage instead of its normal damage type.",
						"The bond ends (conjured weapon vanishes) if I die or it's " + (typePF ? "over " : ">") + "5 ft away from me for 1 min.",
					]),
					action: [["bonus action", "Conjure/Bond Pact Weapon"]],
					calcChanges: {
						atkCalc: [
							function (fields, v, output) {
								if (v.theWea.pactWeapon || ((v.isMeleeWeapon || v.theWea.isMagicWeapon || v.thisWeapon[1]) && /\bpact\b/i.test(v.WeaponTextName))) {
									v.pactWeapon = true;
								}
							},
							"",
							90,
						],
						atkAdd: [
							function (fields, v) {
								if (v.pactWeapon || v.theWea.pactWeapon || ((v.isMeleeWeapon || v.theWea.isMagicWeapon || v.thisWeapon[1]) && /\bpact\b/i.test(v.WeaponTextName))) {
									v.pactWeapon = true;
									fields.Proficiency = true;
									if ((fields.Mod === 1 || fields.Mod === 2) && What("Cha Mod") > What(AbilityScores.abbreviations[fields.Mod - 1] + " Mod")) fields.Mod = 6;
								};
							},
							"If I include the word 'Pact' in a melee or magic weapon's name, it gets treated as my Pact Weapon. If the attack uses Strength or Dexterity but my Charisma modifier is higher, it will use Charisma instead.",
							90,
						],
					},
				},
				"devouring blade (req: lvl 12+, thirsting blade)": {
					name: "Devouring Blade",
					source: [["SRD24", 72], ["PHB24", 155]],
					minlevel: 12,
					submenu: ["[Warlock level 12+]", "[improves Pact of the Blade]"],
					prereqeval: function (v) {
						return v.choiceActive.indexOf("thirsting blade (req: lvl 5+, pact of the blade)") !== -1;
					},
					description: desc("When I take the Attack action on my turn, I can attack three times with my pact weapon."),
					action: [["action", "Pact Weapon (3 attacks per action)", "Pact Weapon (2 attacks per action)"]],
				},
				"eldritch smite (req: lvl 5+, pact of the blade)": {
					name: "Eldritch Smite",
					source: [["SRD24", 72], ["PHB24", 155]],
					minlevel: 5,
					submenu: ["[Warlock level  5+]", "[improves Pact of the Blade]"],
					prereqeval: function (v) { return v.choiceActive.indexOf("pact of the blade") !== -1; },
					description: desc("Once per turn when I hit a creature with my pact weapon, I can expend a Pact Magic spell slot to deal it 1d8+1d8/slot level Force damage and knock it Prone if it is Huge or smaller."),
					additional: levels.map(function (n) {
						// No. of d8s = Pact Magic spell slot level + 1
						var nmbr = n < 3 ? 2 : n < 5 ? 3 : n < 7 ? 4 : n < 9 ? 5 : 6;
						return "+" + nmbr + "d8 Force damage";
					}),
				},
				"lifedrinker (req: lvl 9+, pact of the blade)": {
					name: "Lifedrinker",
					source: [["SRD24", 73], ["PHB24", 156]],
					minlevel: 9,
					submenu: ["[Warlock level  9+]", "[improves Pact of the Blade]"],
					prereqeval: function (v) { return v.choiceActive.indexOf("pact of the blade") !== -1; },
					description: desc("Once per turn when I hit a creature with my pact weapon, I can deal +1d6 Necrotic, Psychic, or Radiant damage, and I can use one HD to heal myself for its roll plus my " + (typePF ? "Constitution" : "Con") + " modifier."),
					calcChanges: {
						atkAdd: [
							function (fields, v) {
								if (v.pactWeapon) fields.Description += (fields.Description ? "; " : "") + "Lifedrinker";
							},
							"My pact weapons have the Lifedrinker feature: Once per turn when I hit a creature with my pact weapon, I can deal +1d6 Necrotic, Psychic, or Radiant damage, and I can expend and roll one Hit Point Dice to heal myself for the amount rolled plus my Constitution modifier.",
						],
					},
				},
				"thirsting blade (req: lvl 5+, pact of the blade)": {
					name: "Thirsting Blade",
					source: [["SRD24", 75], ["PHB24", 157]],
					minlevel: 5,
					submenu: ["[Warlock level  5+]", "[improves Pact of the Blade]"],
					prereqeval: function (v) { return v.choiceActive.indexOf("pact of the blade") !== -1; },
					description: desc("When I take the Attack action on my turn, I can attack twice with my pact weapon."),
					action: [["action", "Pact Weapon (2 attacks per action)"]],
				},
				// Pact of the Chain tree
				"pact of the chain": {
					name: "Pact of the Chain",
					submenu: ["[Warlock level  0+]", "[improves Pact of the Chain]"],
					source: [["SRD24", 74], ["PHB24", 157]],
					description: desc([
						"As a Magic action, I can cast *Find Familiar* without expending a spell slot. When I do so, I can have the familiar take on a special form (see Companion page).",
						"Additionally, when I take the Attack action, I can forgo one of my attacks to allow my familiar to use its Reaction to make one attack of its own.",
					]),
					spellcastingBonus: [{
						name: "Pact of the Chain",
						spells: ["find familiar"],
						selection: ["find familiar"],
						firstCol: "atwill",
					}],
					spellChanges: {
						"find familiar": {
							time: "Act",
							ritual: false,
							changes: "With the Pact of the Chain invocation I can cast *Find Familiar* as a Magic action without expending a spell slot.",
						},
					},
				},
				"investment of the chain master (req: lvl 5+, pact of the chain)": {
					name: "Investment of the Chain Master",
					source: [["SRD24", 73], ["PHB24", 156]],
					minlevel: 5,
					submenu: ["[Warlock level  5+]", "[improves Pact of the Chain]"],
					prereqeval: function (v) { return v.choiceActive.indexOf("pact of the chain") !== -1; },
					description: desc([
						"When I cast Find Familiar, the summoned create has additional benefits.",
						" \u2022 ***Aerial or Aquatic***. It gains a Fly or Swim speed of 40 ft (my choice at casting).",
						" \u2022 ***Quick Attack***. As a Bonus Action, I can command it to take the Attack action.",
						" \u2022 ***Damage***. I can have it deal Necrotic or Radiant damage instead of Bludg., Pierc., or Slash.",
						" \u2022 ***My Save DC***. If it forces a creature to make a saving throw, it uses my spell save DC.",
						" \u2022 ***Resistance***. As a Reaction when it takes damage, I can grant it resistance vs that damage.",
					]),
					action: [
						["bonus action", "Chain Master: Quick Attack"],
						["reaction", "Chain Master: Resistance"],
					],
					calcChanges: {
						companionCallback: [
							function (prefix, oCrea, bAdd, sCompType) {
								if (sCompType !== "pact_of_the_chain") return;
								// Amend the Traits
								var isMetric = What("Unit System") === "metric";
								var spd = isMetric ? ConvertToMetric("40 ft", 0.5) : "40 ft";
								var feaFld = prefix + "Comp.Use.Features";
								if (bAdd) {
									var strFea = "##\u25C6 Investment of the Chain Master##. The " + oCrea.nameThis + " gains a Fly or Swim speed of " + spd + " (master's choice), uses its master's spell save DC instead of its own DCs, and can deal Necrotic or Radiant damage instead of Bludgeoning, Piercing, or Slashing.";
									AddString(feaFld, strFea, true);
								} else {
									var strRx = "[\\n\\r]?.*Investment of the Chain Master.*";
									RemoveString(feaFld, strRx, false, true);
								}
								// Amend the speed
								var spdFld = prefix + "Comp.Use.Speed";
								var hasFlySpeed = oCrea.speed.match(/fly.?(\d+).?(ft|m)/i);
								var hasSwimSpeed = oCrea.speed.match(/swim.?(\d+).?(ft|m)/i);
								if (hasFlySpeed && hasSwimSpeed) {
									// If it has both speeds, but one 40+ ft, upgrade the other
									var baseFlySpeed = Number(hasFlySpeed[1]);
									var baseSwimSpeed = Number(hasSwimSpeed[1]);
									if (baseFlySpeed < 40 && baseSwimSpeed >= 40) {
										var replaceThis = "fly.?\d+.?(ft|m)"
										var replaceWith = bAdd ? "fly " + spd : isMetric ? ConvertToMetric(hasFlySpeed[0], 0.5) : hasFlySpeed[0];
										ReplaceString(spdFld, replaceWith, undefined, replaceThis, true);
									} else if (baseFlySpeed >= 40 && baseSwimSpeed < 40) {
										var replaceThis = "swim.?\d+.?(ft|m)"
										var replaceWith = bAdd ? "swim " + spd : isMetric ? ConvertToMetric(hasSwimSpeed[0], 0.5) : hasSwimSpeed[0];
										ReplaceString(spdFld, replaceWith, undefined, replaceThis, true);
									}
									// If it has both speeds, but either both already 40 ft or neither 40 ft, then let player decide which to upgrade manually (i.e. do nothing)
								} else {
									// Doesn't have both speeds, so add the missing
									var strSpd = bAdd ? "fly or swim " + spd : ",?\s?fly or swim \d+ ?(m|ft)";
									if (!hasFlySpeed && hasSwimSpeed) {
										strSpd = bAdd ? "fly " + spd : ",?\s?fly \d+ ?(m|ft)";
									} else if (hasFlySpeed && !hasSwimSpeed) {
										strSpd = bAdd ? "swim " + spd : ",?\s?swim \d+ ?(m|ft)";
									}
									if (bAdd) {
										AddString(spdFld, strSpd, typePF ? ",\n" : ", ");
									} else {
										RemoveString(spdFld, strSpd, false, true);
									}
								}
								// Amend the attacks
								for (var i = 0; i < 3; i++) {
									if (oCrea.attacks && oCrea.attacks[i] && oCrea.attacks[i].dc) {
										oCrea.attacks[i].useSpellMod = "warlock";
									}
									var baseFld = prefix + "Comp.Use.Attack." + (i + 1);
									if (!What(baseFld + ".Weapon Selection")) continue;
									var weaDmgTypeFld = baseFld + ".Damage Type";
									var weaDmgTypeFldVal = What(weaDmgTypeFld);
									var weaDescrFld = baseFld + ".Description";
									var weaDescrFldVal = What(weaDescrFld);
									var dmgTypesRx = bAdd ? /((bludg(eon)?|pierc|slash)(ing|\.)?)/i : /((bludg(eon)?|pierc|slash)(ing|\.)?)\*/i;
									if (dmgTypesRx.test(weaDmgTypeFld.value)) {
										Value(weaDmgTypeFld, weaDmgTypeFldVal.replace(dmgTypesRx, "$1" + (bAdd ? "*" : "")));
										if (bAdd) AddString(weaDescrFld, "*or Necrotic or Radiant", "; ");
									}
									if (!bAdd) {
										Value(weaDescrFld, weaDescrFldVal.replace(/[,; ]*\* Necrotic or Radiant/i, ""));
									}
								}
							},
							"My Pact of the Chain familiars gain an extra feature listing the extra bonuses they gain.",
						],
					},
				},
				// Pact of the Tome tree
				"pact of the tome": {
					name: "Pact of the Tome",
					submenu: ["[Warlock level  0+]", "[improves Pact of the Tome]"],
					source: [["SRD24", 74], ["PHB24", 157]],
					description: desc("I have a Book of Shadows with three cantrips and two 1st-level Ritual spells. While the book is on my person, I have them prepared as Warlock spells. I can use the book as a Spellcasting Focus. I can conjure a replacement, and pick new spells, at the end of a Short or Long Rest."),
					eval: function () {
						// Create a separate spell list entry for this, so its not confusing which cantrips/spells can be selected for it.
						CurrentSpells["warlock-book of shadows"] = {
							name: "Book of Shadows",
							ability: "warlock",
							list: { level: [0, 1], ritual: true },
							known: { cantrips: 3, spells: "list", prepared: [2] },
							refType: "feat",
							level: 1, // needed to show the prepared section
							typeList: 4, // enable the last radio button by default
						};
						SetStringifieds("spells"); CurrentUpdates.types.push("spells");
					},
					removeeval: function () {
						delete CurrentSpells["warlock-book of shadows"];
						SetStringifieds("spells"); CurrentUpdates.types.push("spells");
					},
				},
				"gift of the protectors (req: lvl 9+, pact of the tome)": {
					name: "Gift of the Protectors",
					source: [["SRD24", 73], ["PHB24", 156]],
					minlevel: 9,
					submenu: ["[Warlock level  9+]", "[improves Pact of the Tome]"],
					prereqeval: function (v) { return v.choiceActive.indexOf("pact of the tome") !== -1; },
					description: desc([
						"My Book of Shadows has a new page. As an action, a creature can write their name on it if I permit them. The page can contain my Charisma modifier of names (minimum 1).",
						"Once per Long Rest when someone listed on the page is reduced to 0 HP but not killed, they drop to 1 HP instead. As a Magic action, I can erase a name by touching it.",
					]),
					usages: 1,
					recovery: "Long Rest",
					action: [["action", " (write/erase)"]],
				},
			},
			"pact magic": {
				name: "Pact Magic",
				source: [["SRD24", 71], ["PHB24", 153]],
				minlevel: 1,
				description: desc("I can cast Warlock cantrips/spells I know, using Cha as spellcasting ability. I can use Arcane Focus as Spellcasting Focus for them. I can swap 1 cantrip and 1 spell when I gain a level."),
				additional: levels.map(function (n, idx) {
					var cantr = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4][idx];
					var splls = [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15][idx];
					var slots = n < 2 ? 1 : n < 11 ? 2 : n < 17 ? 3 : 4;
					var slLvl = n < 3 ? 1 : n < 5 ? 2 : n < 7 ? 3 : n < 9 ? 4 : 5;
					var sltxt = typePF ? "level " + slLvl : Base_spellLevelList[slLvl];
					return cantr + " cantrips \x26 " + splls + " spells; " + slots + "\xD7 " + sltxt + " spell slot";
				}),
			},
			"magical cunning": {
				name: "Magical Cunning",
				source: [["SRD24", 72], ["PHB24", 154]],
				minlevel: 2,
				description: levels.map(function (n) {
					var amount = n < 20 ? "half my max number of" : "all my expended"
					return desc("I can perform a 1 min esoteric rite to regain " + amount + " Pact Magic spells slots.");
				}),
				recovery: "Long Rest",
				usages: 1,
				additional: levels.map(function (n) {
					if (n < 2) return "";
					var nmbr = n < 11 ? 1 : n < 20 ? 2 : "all";
					return nmbr + " spell slot" + (nmbr === 1 ? "" : "s");
				}),
			},
			"subclassfeature3": {
				name: "Warlock Subclass",
				source: [["SRD24", 72], ["PHB24", 154]],
				minlevel: 3,
				description: desc('Choose a Warlock Subclass using the "Class" button/bookmark or type its name into the "Class" field.'),
			},
			"contact patron": {
				name: "Contact Patron",
				source: [["SRD24", 72], ["PHB24", 155]],
				minlevel: 9,
				description: desc("I always have *Contact Other Plane* prepared. Once per Long Rest, I can cast it without expending a spell slot and then automatically succeed on its saving throw."),
				spellcastingBonus: [{
					name: "Contact Patron",
					spells: ["contact other plane"],
					selection: ["contact other plane"],
					firstCol: "oncelr+markedbox",
				}],
			},
			"mystic arcanum": {
				name: "Mystic Arcanum",
				source: [["SRD24", 72], ["PHB24", 155]],
				minlevel: 11,
				description: desc("I can choose one Warlock spell for each level above. I can cast each of these once per Long Rest without expending a spell slot. Whenever I gain a Warlock level, I can change one pick."),
				additional: ["", "", "", "", "", "", "", "", "", "", "6th level", "6th level", "6th and 7th level", "6th and 7th level", "6th, 7th, and 8th level", "6th, 7th, and 8th level", "6th, 7th, 8th, and 9th level", "6th, 7th, 8th, and 9th level", "6th, 7th, 8th, and 9th level", "6th, 7th, 8th, and 9th level"],
				spellcastingBonus: [{
					name: "Mystic Arcanum (6th-level)",
					"class": "warlock",
					level: [6, 6],
				}, {
					name: "Mystic Arcanum (7th-level)",
					"class": "warlock",
					level: [7, 7],
					times: levels.map(function (n) { return n < 13 ? 0 : 1; }),
				}, {
					name: "Mystic Arcanum (8th-level)",
					"class": "warlock",
					level: [8, 8],
					times: levels.map(function (n) { return n < 15 ? 0 : 1; }),
				}, {
					name: "Mystic Arcanum (9th-level)",
					"class": "warlock",
					level: [9, 9],
					times: levels.map(function (n) { return n < 17 ? 0 : 1; }),
				}],
				calcChanges: {
					spellAdd: [
						function (spellKey, spellObj, spName, isDuplicate, isBonusSpell) {
							// Special treatment for Mystic Arcanum spells (any warlock spell level 6 or higher).
							if (spName === "warlock" && spellObj.level >= 6) {
								var isMysticArcanumSelection = isBonusSpell && CurrentSpells.warlock.bonus["mystic arcanum"].some(function (n) { return n.selection[0] === spellKey; });
								// Add Once per Long Rest checkbox for the Mystic Arcanum spells. Put a checked box on a full class list.
								if (isMysticArcanumSelection && !spellObj.firstCol) {
									spellObj.firstCol = CurrentSpells.warlock.typeList === 4 ? "checkedbox" : "oncelr";
								}
								// Can't upcast Mystic Arcanum spells. Skip bonus spells that are not part of the Mystic Arcanum selection.
								var notMysticArcanumSpell = isBonusSpell && !isMysticArcanumSelection;
								if (spellObj.allowUpCasting === undefined && spellObj.level < 9 && !notMysticArcanumSpell) {
									return removeSpellUpcasting(spellObj);
								}
							}
						},
						"Mystic Arcanum spells can't be upcast.",
					],
				},
			},
			"eldritch master": {
				name: "Eldritch Master",
				source: [["SRD24", 72], ["PHB24", 155]],
				minlevel: 20,
				description: " [regain all slots with Magical Cunning]",
			},
		},
	},

	"wizard": {
		regExpSearch: /wizard/i,
		name: "Wizard",
		source: [["SRD24", 77], ["PHB24", 165]],
		primaryAbility: "Intelligence",
		abilitySave: 4,
		prereqs: "Intelligence 13",
		improvements: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5],
		die: 6,
		saves: ["Int", "Wis"],
		skillstxt: {
			primary: "Choose 2: Arcana, History, Insight, Investigation, Medicine, Nature, or Religion.",
		},
		weaponProfs: {
			primary: [true, false],
		},
		startingEquipment: [{
			gold: 5,
			pack: "scholar",
			equipright: [
				["Robe", "", 4],
				["Staff arcane focus", "", 4],
				["Daggers", 2, 1],
				["Spellbook", "", 3],
			],
			equip1stPage: {
				weapons: ["Quarterstaff", "Dagger"],
			},
		}, {
			gold: 55,
		}],
		subclasses: ["Wizard Subclass", ["wizard-evoker"]],
		subclassGainedLevel: 3,
		spellcastingFactor: 1,
		spellcastingKnown: {
			cantrips: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
			spells: "book",
			prepared: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25],
			cantripsPrepare: true,
		},
		features: {
			"_spellcasting": {
				name: "Spellcasting",
				source: [["SRD24", 77], ["PHB24", 165]],
				minlevel: 1,
				description: desc("I can cast Wizard cantrips/spells, using Intelligence as my spellcasting ability. I can use an Arcane Focus as a Spellcasting Focus for them. Whenever I finish a Long Rest, I can change 1 cantrip to another Wizard cantrip and all my prepared spells to spells in my spellbook. Whenever I gain a Wizard level, I add two spells for which I have spell slots to my spellbook."),
				additional: levels.map(function (n, idx) {
					var cantrips = [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5][idx];
					var spells = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25][idx];
					return cantrips + " cantrips known \x26 " + spells + " spells to prepare";
				}),
				toNotesPage: [{
					name: "Expanding and Replacing a Spellbook",
					source: [["SRD24", 78], ["PHB24", 167]],
					note: [
						"The spells I add to my spellbook as I gain levels reflect my ongoing magical research, but I might find other spells during my adventures that I can add to the book. I could discover a Wizard spell on a Spell Scroll for example, and then copy it into my spellbook.",
						"##Copying a Spell into the Book##. When I find a level 1+ Wizard spell, I can copy it into my spellbook if it's of a level I can prepare and if I have time to copy it. For each level of the spell, the transcription takes 2 hours and costs 50 gp. Afterward I can prepare the spell like the other spells in my spellbook.",
						"##Copying the Book##. I can copy a spell from my spellbook into another book. This is like copying a new spell into my spellbook but faster, since I already know how to cast the spell. I need spend only 1 hour and 10 GP for each level of the copied spell.",
						"If I lose my spellbook, I can use the same procedure to transcribe the Wizard spells that I have prepared into a new spellbook. Filling out the remainder of the new book requires me to find new spells to do so. For this reason, many wizards keep a backup spellbook.",
					],
				}],
			},
			"ritual adept": {
				name: "Ritual Adept",
				source: [["SRD24", 78], ["PHB24", 166]],
				minlevel: 1,
				description: desc("I can cast any Ritual spell as a Ritual directly from my spellbook without having " + (typePF ? "them" : "it") + " prepared."),
			},
			"arcane recovery": {
				name: "Arcane Recovery",
				source: [["SRD24", 78], ["PHB24", 166]],
				minlevel: 1,
				description: desc("When I finish a Short Rest, I can recover half my level in spell slot levels (max level 5 slots)."),
				additional: levels.map(function (n) {
					var lvls = Math.ceil(n / 2);
					return lvls + " level" + (lvls > 1 ? "s" : "") + " of spell slots";
				}),
				usages: 1,
				recovery: typePF ? "LR" : "Long Rest",
			},
			"scholar": function () {
				var a = {
					name: "Scholar",
					source: [["SRD24", 78], ["PHB24", 166]],
					minlevel: 2,
					description: ' #[Select option with "Choose Feature"]#' + desc('I gain Expertise in one of these skills in which I have proficiency: Arcana, History, Investigation, Medicine, Nature, or Religion. Use the "Choose Feature" button to select it.'),
					skillstxt: "I gain Expertise in one skill: Arcana, History, Investigation, Medicine, Nature, or Religion.",
					choices: ["Arcana Expertise", "History Expertise", "Investigation Expertise", "Medicine Expertise", "Nature Expertise", "Religion Expertise"],
				};
				for (var i = 0; i < a.choices.length; i++) {
					var attr = a.choices[i].toLowerCase();
					var skill = a.choices[i].replace(" Expertise", "");
					a[attr] = {
						name: "Scholar: " + skill,
						description: " [Expertise in " + skill + "]",
						skills: [[skill, "only"]],
						prereqeval: function (v) {
							var skill = v.choice.replace(/ expertise/i, "");
							return v.skillProfsLC.indexOf(skill) === -1 ? false : v.skillExpertiseLC.indexOf(skill) === -1 ? true : "markButDisable";
						},
					};
				}
				return a;
			}(),
			"subclassfeature3": {
				name: "Wizard Subclass",
				source: [["SRD24", 78], ["PHB24", 167]],
				minlevel: 3,
				description: desc('Choose a Wizard Subclass using the "Class" button/bookmark or type its name into the "Class" field.'),
			},
			"memorize spell": {
				name: "Memorize Spell",
				source: [["SRD24", 79], ["PHB24", 167]],
				minlevel: 5,
				description: desc("When I finish a Short Rest, I can change one prepared Wizard spell to another in my book."),
			},
			"spell mastery": {
				name: "Spell Mastery",
				source: [["SRD24", 79], ["PHB24", 167]],
				minlevel: 18,
				description: desc("I pick a level 1 and a level 2 spell in my spellbook with a casting time of an action. I always have them prepared and can cast them at their lowest level without using a spell slot. Whenever I finish a Long Rest, I can replace 1 pick with another eligible spell."),
				spellcastingBonus: [{
					name: "Spell Mastery level 1",
					"class": "wizard",
					level: [1, 1],
					firstCol: "Sp", // So the automation keeps it as a duplicate
					spellMasteryLevel: 1,
				}, {
					name: "Spell Mastery level 2",
					"class": "wizard",
					level: [2, 2],
					firstCol: "Sp", // So the automation keeps it as a duplicate
					spellMasteryLevel: 2,
				}],
				calcChanges: {
					spellList: [
						function (spList, spName, spType) {
							// Limit the selectable spells to those in the spellbook
							// This has the downside that newly added spells to the spellbook are only selectable the next time the dialog is opened
							if (spList.spellMasteryLevel && CurrentSpells.wizard && CurrentSpells.wizard.selectSp) {
								var oWiz = CurrentSpells.wizard;
								var spellbook = oWiz.selectSp.concat(oWiz.selectBo);
								if (oWiz.extra && oWiz.extraSpecial) spellbook = spellbook.concat(oWiz.extra);
								var oneActionSpells = spellbook.filter(function (spell) {
									return SpellsList[spell] && /\b(Act|1 ?a)/i.test(SpellsList[spell].time) && SpellsList[spell].level === spList.spellMasteryLevel;
								});
								if (oneActionSpells.length) {
									spList.spells = oneActionSpells;
									spList.class = undefined;
								}
							}
						},
						"The selectable spells for Spell Mastery are generated from the level 1 and 2 spells in the spellbook that have a casting time of one action. This means that when you add new level 1 or level 2 spells, they will only be selectable for Spell Mastery after closing and re-opening the Wizard's spell selection dialog.",
					],
					spellAdd: [
						function (spellKey, spellObj, spName, isDuplicate) {
							if (spName !== "wizard" || spellObj.level < 1 || spellObj.level > 2 || !CurrentSpells.wizard) return;
							var masterySpells = CurrentSpells.wizard.bonus["spell mastery"].map(function (n) {
								return n.selection[0];
							});
							if (masterySpells.indexOf(spellKey) !== -1) {
								if (isDuplicate) {
									// Remove upcasting from the "atwill" version
									removeSpellUpcasting(spellObj);
									spellObj.firstCol = "atwill";
								} else {
									// Mark the regular version as always prepared
									spellObj.firstCol = "markedbox";
								}
								spellObj.changesObj["Changes by Wizard: Spell Mastery"] = "\n \u2022 I have the spells picked for my Spell Mastery always prepared, and can cast them at will without expending a spell slot, but then at their lowest level.";
								return true;
							}
						},
						"",
					],
				},
			},
			"signature spells": {
				name: "Signature Spells",
				source: [["SRD24", 79], ["PHB24", 167]],
				minlevel: 20,
				description: desc("I pick two 3rd-level spells from my spellbook. I always have these spells prepared and I can cast each once per Short Rest without expending a spell slot."),
				spellcastingBonus: [{
					name: "Signature Spells",
					"class": "wizard",
					level: [3, 3],
					firstCol: "Sp", // So the automation keeps it as a duplicate
					times: 2,
					signatureSpell: true,
				}],
				calcChanges: {
					spellList: [
						function (spList, spName, spType) {
							// Limit the selectable spells to those in the spellbook
							// This has the downside that newly added spells to the spellbook are only selectable the next time the dialog is opened
							if (spList.signatureSpell && CurrentSpells.wizard && CurrentSpells.wizard.selectSp) {
								var oWiz = CurrentSpells.wizard;
								var spellbook = oWiz.selectBo.filter(function (spell) {
									// Don't add things selected as Signature Spell
									return !spList.selection || spList.selection.indexOf(spell) === -1;
								}).concat(oWiz.selectSp);
								if (oWiz.extra && oWiz.extraSpecial) spellbook = spellbook.concat(oWiz.extra);
								var spellByLvl = CreateSpellList({ spells: spellbook }, false, false, true);
								if (spellByLvl[3].length) {
									spList.class = undefined;
									spList.spells = spellByLvl[3];
								}
							}
						},
						"The selectable spells for Signature Spells are generated from the level 3 spells in the spellbook. This means that when you add a new level 3 spell, it will only be selectable as a Signature Spell after closing and re-opening the Wizard's spell selection dialog.",
					],
					spellAdd: [
						function (spellKey, spellObj, spName, isDuplicate) {
							if (spName !== "wizard" || spellObj.level !== 3 || !CurrentSpells.wizard) return;
							var signatureSpells = CurrentSpells.wizard.bonus["signature spells"][0].selection;
							if (signatureSpells.indexOf(spellKey) !== -1) {
								if (isDuplicate) {
									// Remove upcasting from the "oncesr" version
									removeSpellUpcasting(spellObj);
									spellObj.firstCol = "oncesr";
								} else {
									// Mark the regular version as always prepared
									spellObj.firstCol = "markedbox";
								}
								spellObj.changesObj["Changes by Wizard: Signature Spells"] = "\n \u2022 I have the spells picked as my Signature Spells always prepared, and can cast each once per short rest without expending a spell slot, but then at their lowest level.";
								return true;
							}
						},
						"",
					],
				},
			},
		},
	},
};

var Base_ClassSubList = {
	"barbarian-berserker": {
		regExpSearch: /^((?=.*\b(berserker|berserk|berserkr|ulfheoinn|ulfheonar)s?\b)|((?=.*warrior)(?=.*(odin|thor)))).*$/i,
		subname: "Path of the Berserker",
		subnameShort: "Berserker",
		fullname: "Berserker",
		source: [["SRD24", 30], ["PHB24", 54]],
		abilitySave: 1,
		features: {
			"subclassfeature3": {
				name: "Frenzy",
				source: [["SRD24", 30], ["PHB24", 54]],
				minlevel: 3,
				description: desc("If I use Reckless Attack " + (typePF ? "while Raging" : "in Rage") + ", my 1st Strength attack hit on my turn deals extra damage."),
				additional: levels.map(function (n) {
					return "+" + (n < 9 ? 2 : n < 16 ? 3 : 4) + "d6 damage";
				}),
				calcChanges: {
					atkAdd: [
						function (fields, v) {
							var lvl = classes.known.barbarian ? classes.known.barbarian.level : false;
							if (lvl && (v.isWeapon || v.baseWeaponName === "unarmed strike") && fields.Mod === 1 && /\bfrenzy\b/i.test(v.WeaponTextName)) {
								var multiplier = lvl < 9 ? 2 : lvl < 16 ? 3 : 4;
								fields.Description += (fields.Description ? "; " : "") + "1/turn +" + multiplier + "d6 damage";
							}
						},
						'Add the text "Frenzy" to the name of a weapon that uses Strength to have the Frenzy bonus damage added to its description.',
					],
				},
			},
			"subclassfeature6": {
				name: "Mindless Rage",
				source: [["SRD24", 30], ["PHB24", 54]],
				minlevel: 6,
				description: desc("While Raging, I'm immune to being Charmed or Frightened. These end when I enter Rage."),
				savetxt: { immune: ["Charmed (in Rage)", "Frightened (in Rage)"] },
			},
			"subclassfeature10": {
				name: "Retaliation",
				source: [["SRD24", 30], ["PHB24", 54]],
				minlevel: 10,
				description: desc("As a Reaction when a creature within 5 ft damages me, I can make a melee attack vs it."),
				action: [["reaction", " (after taking damage)"]],
			},
			"subclassfeature14": {
				name: "Intimidating Presence",
				source: [["SRD24", 30], ["PHB24", 54]],
				minlevel: 14,
				description: desc("As a Bonus Action, I can have any creature of my choice within 30 ft make a Wisdom save or be Frightened of me for 1 minute (DC 8 + Str mod + PB). They can repeat this save at the end of each of their turns. I can expend a use of Rage to restore use of this feature."),
				action: [["bonus action", ""]],
				usages: 1,
				recovery: "Long Rest",
				altResource: "Rage",
			},
		},
	},

	"bard-lore": {
		regExpSearch: /^(?=.*(college|bard|minstrel|troubadour|jongleur))(?=.*lore).*$/i,
		subname: "College of Lore",
		subnameShort: "Lore",
		source: [["SRD24", 35], ["PHB24", 66]],
		features: {
			"subclassfeature3": {
				name: "Bonus Proficiencies",
				source: [["SRD24", 35], ["PHB24", 66]],
				minlevel: 3,
				description: desc("I gain proficiency with three skills of my choice."),
				skillstxt: "Choose any three skills.",
			},
			"subclassfeature3.1": {
				name: "Cutting Words",
				source: [["SRD24", 35], ["PHB24", 66]],
				minlevel: 3,
				description: desc("As a Reaction when a creature I can see within 60 ft makes a damage roll or succeeds on an ability check or attack roll, I can expend and roll a Bardic Inspiration Die to subtract it from the result to reduce the damage or potentially causing it to fail or miss."),
				action: [["reaction", ""]],
				additional: "1 Bardic Inspiration",
			},
			"subclassfeature6": {
				name: "Magical Discoveries",
				source: [["SRD24", 35], ["PHB24", 66]],
				minlevel: 6,
				description: desc("I learn two cantrips or spells from the Cleric, Druid, or Wizard spell list. These must be of a level for which I have spell slots. I can swap one for another whenever I gain a Bard level."),
				spellcastingBonus: [{
					name: "Magical Discovery",
					"class": ["cleric", "druid", "wizard"],
					times: 2,
				}],
			},
			"subclassfeature14": {
				name: "Peerless Skill",
				source: [["SRD24", 35], ["PHB24", 67]],
				minlevel: 14,
				description: desc("When I fail an ability check or attack roll, I can expend and roll one Bardic Inspiration Die to add it to the result, potentially causing it to succeed. On a failure, the BID isn't expended."),
			},
		},
	},

	"cleric-life": {
		regExpSearch: /^(?=.*(cleric|priest|clergy|acolyte))(?=.*\b(life|living|healing)\b).*$/i,
		subname: "Life Domain",
		source: [["SRD24", 40], ["PHB24", 73]],
		features: {
			"subclassfeature3": {
				name: "Disciple of Life",
				source: [["SRD24", 40], ["PHB24", 73]],
				minlevel: 3,
				description: desc("When a spell I cast with a spell slot restores HP, it restores extra 2 + slot level HP that turn."),
				spellcastingExtra: ["bless", "cure wounds", "aid", "lesser restoration", "mass healing word", "revivify", "aura of life", "death ward", "greater restoration", "mass cure wounds"],
				calcChanges: {
					spellAdd: [
						/**
						 * Omitted because they only increase max HP, but don't restore any:
						 *   Aid, Heroes' Feast
						 * Omitted because they don't restore HP on the turn they're cast:
						 *   Alustriel's Mooncloak, Aura of Life, Goodberry, Simbul's Synostodweomer
						 * Included because they restore HP from 0 to 1:
						 *   Revivify, Raise Dead
						*/
						function (spellKey, spellObj, spName) {
							var castObj = CurrentSpells[spName];
							// Stop if the spell is psionic, has no level, is At Will (no spell slot), or the source doesn't use spell slots (no `factor` attribute)
							if (spellObj.psionic || !spellObj.level || spellObj.firstCol === "atwill" || !castObj.factor) return;
							var disallowUpCasting = (castObj.allowUpcasting === false || spellObj.allowUpCasting === false) && spellObj.allowUpCasting !== false;
							var extraHP = (spellObj.level + 2) + (disallowUpCasting ? "" : "+1/SL");
							var exemption = false;
							switch (spellKey) {
								// Legacy - from XGtE
								case "enervation":
									spellObj.description = getSpellShortDescription(spellKey, spellObj).replace("heal half; see B", "heal half (at cast +" + extraHP + ")");
									return true;
								case "life transference":
									spellObj.description = getSpellShortDescription(spellKey, spellObj).replace("heals twice that in HP", "heals twice that +" + extraHP + " HP");
									return true;
								// Only at cast
								case "vampiric touch":
									spellObj.description = spellObj.description.replace("half the", "half").replace("Act to", "Act");
								case "conjure celestial-1-healing light":
								case "aura of vitality":
									spellObj.description = getSpellShortDescription(spellKey, spellObj).replace(/\bHP\b|dmg dealt/i, "$& (at cast +" + extraHP + ")");
									return true;
								// Not generic, needs special attention
								case "arcane vigor":
									spellObj.description = spellObj.description.replace(/in HP/i, "+ " + extraHP + " HP");
									return true;
								case "mass heal":
									spellObj.description = spellObj.description.replace(/crea(tures)? in range; each.*?cure[sd]/i, "crea in range; each then +11 HP \x26 cured").replace(", and", ",");
									return true;
								// Would match, but shouldn't get a bonus
								case "alustriel's mooncloak-1-end early":
									return false;
								// Exemptions, not instantaneous but work well with `genericSpellDmgEdit`
								case "regenerate":
									exemption = true;
								// Instantaneous heal spells (and exemptions) processed automatically
								default:
									if ((!exemption && !/instant/i.test(spellObj.duration)) || !genericSpellDmgEdit(spellKey, spellObj, "heal", 2 + spellObj.level, true)) return;
									if (spellObj.level < 9 && spellObj.allowUpCasting !== false) genericSpellDmgEdit(spellKey, spellObj, "heal", "1/SL", true);
									return true;
							}
						},
						"When a spell I cast with a spell slot restores Hit Points to a creature, that creature regains 2 plus the spell slot's level additional Hit Points on the turn I cast the spell.",
					],
				},
			},
			"subclassfeature3.1": {
				name: "Preserve Life",
				source: [["SRD24", 40], ["PHB24", 73]],
				minlevel: 3,
				description: desc("As a Magic action, I can expend 1 Channel Divinity to heal Bloodied creatures within 30 ft (me included) up to half their HP maximum. I divide the HP among them as I see fit."),
				additional: levels.map(function (n) {
					return n < 3 ? "" : "1 Channel Divinity; divide " + (n * 5) + (typePF ? "HP" : " Hit Points");
				}),
				action: [["action", " (Channel Divinity)"]],
			},
			"subclassfeature6": {
				name: "Blessed Healer",
				source: [["SRD24", 40], ["PHB24", 74]],
				minlevel: 6,
				description: desc("After I cast a spell with a spell slot that restores HP to another, I regain 2 + slot level HP."),
			},
			"subclassfeature17": {
				name: "Supreme Healing",
				source: [["SRD24", 40], ["PHB24", 74]],
				minlevel: 17,
				description: desc("When I restore HP with a spell or Channel Divinity, I don't roll dice but use their maximum."),
				calcChanges: {
					spellAdd: [
						function (spellKey, spellObj, spName) {
							switch (spellKey) {
								// Cases that needn't be touched
								case "enervation": case "life transference": // XGtE
								case "heal": case "vampiric touch": case "mass heal": // PHB
									return false;
								// Not generic, needs special attention
								case "arcane vigor":
									spellObj.description = spellObj.description.replace(" and roll", "").replace(/(Heal) (roll)/i, "$1 max dice $2");
									return true;
								// Exemptions
								case "conjure celestial":
									if (CurrentCasters.useDependencies) return;
									break;
							}
							// Maximize dice for any healing through spells
							return genericSpellDmgEdit(spellKey, spellObj, "heal", false, false, true, true);
						},
						"When I use a spell that restores Hit Points by rolling one or more dice, I use the highest number possible for each die instead of rolling them.",
					],
				},
			},
		},
	},

	"druid-land": {
		regExpSearch: /^(?=.*druid)(?=.*land).*$/i,
		subname: "Circle of the Land",
		subnameShort: "Land",
		source: [["SRD24", 46], ["PHB24", 84]],
		features: {
			"subclassfeature3": {
				name: "Circle of the Land Spells",
				source: [["SRD24", 46], ["PHB24", 84]],
				minlevel: 3,
				description: ' #[Select option with "Choose Feature"]#' + desc('Whenever I finish a Long Rest, I can choose which type of land I gain automatically prepared spells from: arid, polar, temperate, or tropical. Use the "Choose Feature" button above to either show one of these sets of spells, or all of them.'),
				choices: ["Arid", "Polar", "Temperate", "Tropical", "show all"],
				"arid": {
					name: "Arid Land Circle Spells",
					description: desc("After I finish a Long Rest, I can choose which type of land grants me always prepared spells."),
					spellcastingExtra: ["fire bolt", "burning hands", "blur", "fireball", "blight", "wall of stone"],
				},
				"polar": {
					name: "Polar Land Circle Spells",
					description: desc("After I finish a Long Rest, I can choose which type of land grants me always prepared spells."),
					spellcastingExtra: ["ray of frost", "fog cloud", "hold person", "sleet storm", "ice storm", "cone of cold"],
				},
				"temperate": {
					name: "Temperate Land Circle Spells",
					description: desc("After I finish a Long Rest, I can choose which type of land grants me always prepared spells."),
					spellcastingExtra: ["shocking grasp", "sleep", "misty step", "lightning bolt", "freedom of movement", "tree stride"],
				},
				"tropical": {
					name: "Tropical Land Circle Spells",
					description: desc("After I finish a Long Rest, I can choose which type of land grants me always prepared spells."),
					spellcastingExtra: ["acid splash", "ray of sickness", "web", "stinking cloud", "polymorph", "insect plague"],
				},
				"show all": {
					name: "Circle of the Land Spells",
					description: desc("After a LR, I choose a land for always prepared spells: arid, polar, temperate, or tropical."),
					spellcastingExtra: [
						// arid
						"fire bolt",
						"burning hands",
						"blur",
						"fireball",
						"blight",
						"wall of stone",
						// polar
						"ray of frost",
						"fog cloud",
						"hold person",
						"sleet storm",
						"ice storm",
						"cone of cold",
						// temperate
						"shocking grasp",
						"sleep",
						"misty step",
						"lightning bolt",
						"freedom of movement",
						"tree stride",
						// tropical
						"acid splash",
						"ray of sickness",
						"web",
						"stinking cloud",
						"polymorph",
						"insect plague",
					],
					calcChanges: {
						spellAdd: [
							function (spellKey, spellObj, spName, isDuplicate, isBonusSpell) {
								if (spName !== "druid" || isBonusSpell) return;
								var oRef = ClassSubList["druid-land"].features.subclassfeature3;
								for (var i = 0; i < oRef.choices.length; i++) {
									var chc = oRef.choices[i];
									if (chc === "show all") continue;
									if (oRef[chc.toLowerCase()].spellcastingExtra.indexOf(spellKey) !== -1) {
										spellObj.firstCol = chc.substring(0, 2);
										return;
									}
								}
							},
							'To distinguish between the circle spells from the different lands, the first two letters of each land is shown in the first column on the spell sheet instead of the normal "always prepared" checkbox. Thus, "Ar" for Arid, "Po" for Polar, "Te" for Temperate, and "Tr" for Tropical.',
						],
					},
				},
				choiceDependencies: [{
					feature: "subclassfeature10",
				}],
			},
			"subclassfeature3.1": {
				name: "Land's Aid",
				source: [["SRD24", 46], ["PHB24", 85]],
				minlevel: 3,
				description: levels.map(function (n) {
					var d6 = n < 10 ? 2 : n < 14 ? 3 : 4;
					return desc("As a Magic action, I can expend 1 Wild Shape use to create a 10-ft sphere within 60 ft. Each creature of my choice in it takes " + d6 + "d6 Necrotic damage and can make a Constitution save to halve the damage. One creature of my choice in the area regains " + d6 + "d6 Hit Points.");
				}),
				additional: levels.map(function (n) {
					return n < 3 ? "" : (n < 10 ? 2 : n < 14 ? 3 : 4) + "d6; 1 Wild Shape use";
				}),
				action: [["action", " (1 WS)"]],
			},
			"subclassfeature6": {
				name: "Natural Recovery",
				source: [["SRD24", 46], ["PHB24", 85]],
				minlevel: 6,
				description: desc([
					"As a Magic action, I can cast one of my prepared Circle Spells without expending a spell slot.",
					"When I finish a Short Rest, I can recover half my level in spell slot levels (max level 5 slots).",
				]),
				additional: levels.map(function (n) {
					var lvls = Math.ceil(n / 2);
					var lr = typePF ? "LR; " : "Long Rest; ";
					return "each 1\xD7 per " + lr + lvls +
					" level" + (lvls > 1 ? "s" : "") + " of spell slots";
				}),
				extraLimitedFeatures: [{
					name: "Natural Recovery (Cast Circle Spell)",
					usages: 1,
					recovery: "Long Rest",
				}, {
					name: "Natural Recovery (Regain Spell Slots)",
					usages: 1,
					recovery: "Long Rest",
				}],
				action: [["action", "Natural Recovery (Cast Circle Spell)"]],
			},
			"subclassfeature10": {
				name: "Nature's Ward",
				source: [["SRD24", 46], ["PHB24", 85]],
				minlevel: 10,
				description: ' #[Select option with "Choose Feature"]#' + desc('I am immune to being Poisoned and have Resistance to a damage type associated with the land I\'ve currently chosen for my Circle Spells. Use the "Choose Feature" button above to select a land to add its associated Resistance, or select to show all of them.'),
				savetxt: { immune: ["Poisoned"] },
				choices: ["Arid", "Polar", "Temperate", "Tropical", "show all"],
				choicesNotInMenu: true,
				"arid": {
					name: "Arid Nature's Ward",
					description: desc("I am immune to being Poisoned. I have Fire Resistance while I've got arid land Circle Spells."),
					dmgres: ["Fire"],
				},
				"polar": {
					name: "Polar Nature's Ward",
					description: desc("I am immune to being Poisoned. I have Cold Resistance while I've got polar land Circle Spells."),
					dmgres: ["Cold"],
				},
				"temperate": {
					name: "Temperate Nature's Ward",
					description: desc("I am immune to Poisoned. I have Lightning Resistance while I've temperate land circle spells."),
					dmgres: ["Lightning"],
				},
				"tropical": {
					name: "Tropical Nature's Ward",
					description: desc("I am immune to Poisoned. I have Poison Resistance while I've got tropical land Circle Spells."),
					dmgres: ["Poison"],
				},
				"show all": {
					name: "Nature's Ward",
					description: desc("I am immune to Poisoned. I have Resistance depending on the Circle Spells land I've chosen."),
					dmgres: ["Cold (polar)", "Fire (arid)", "Lightn. (temperate)", "Poison (tropical)"],
				},
			},
			"subclassfeature14": {
				name: "Nature's Sanctuary",
				source: [["SRD24", 46], ["PHB24", 86]],
				minlevel: 14,
				description: desc("As a Magic action, I can expend 1 Wild Shape use to create a 15-ft Cube on ground within 120 ft. It lasts for 1 minute, until I'm incapacitated, or I die. While in this area, my allies and I have Half Cover and my Nature's Ward Resistance. As a Bonus Action, I can move the cube up to 60 ft to ground within 120 ft."),
				additional: "1 Wild Shape use",
				action: [["action", " (create; 1 WS)"], ["bonus action", " (move)"]],
			},
		},
	},

	"fighter-champion": {
		regExpSearch: /champion/i,
		subname: "Champion",
		fullname: "Champion",
		source: [["SRD24", 49], ["PHB24", 96]],
		features: {
			"subclassfeature3": {
				name: "Improved Critical",
				source: [["SRD24", 49], ["PHB24", 96]],
				minlevel: 3,
				description: desc("I score a Critical Hit with my weapon and unarmed strike attacks on a roll of 19 and 20."),
				calcChanges: {
					atkAdd: [
						function (fields, v) {
							if ((v.isWeapon || v.baseWeaponName === "unarmed strike") && !v.CritChance && !v.isDC && classes.known.fighter && classes.known.fighter.level < 15) {
								fields.Description += (fields.Description ? "; " : "") + "Crit on 19-20";
								v.CritChance = 19;
							};
						},
						"My weapon and unarmed strike attacks score a Critical Hit on a to hit roll of both 19 and 20.",
						19,
					],
				},
			},
			"subclassfeature3.1": {
				name: "Remarkable Athlete",
				source: [["SRD24", 49], ["PHB24", 96]],
				minlevel: 3,
				description: desc("After I score a Critical Hit, I can move half my Speed without provoking Opportunity Attacks. I have Advantage on Initiative rolls and Strength (Athletics) checks."),
				advantages: [
					["Initiative", true],
					["Athletics", true],
				],
			},
			"subclassfeature7": {
				name: "Additional Fighting Style",
				source: [["SRD24", 49], ["PHB24", 96]],
				minlevel: 7,
				description: ' #[Select option with "Choose Feature"]#' + desc('Choose another Fighting Style Feat using the "Choose Feature" button above.'),
				choicesFightingStyles: {
					namePrefix: "Additional Fighting Style: ",
				},
			},
			"subclassfeature10": {
				name: "Heroic Warrior",
				source: [["SRD24", 49], ["PHB24", 96]],
				minlevel: 10,
				description: desc("I can give myself Heroic Inspiration whenever I start my turn in combat without it."),
			},
			"subclassfeature15": {
				name: "Superior Critical",
				source: [["SRD24", 49], ["PHB24", 96]],
				minlevel: 15,
				description: desc("I now score a Critical Hit with my weapons \x26 unarmed strikes on a roll of 18, 19, and 20."),
				calcChanges: {
					atkAdd: [
						function (fields, v) {
							if ((!v.isWeapon && v.baseWeaponName !== "unarmed strike") || v.isDC) return;
							if (v.CritChance && v.CritChance > 18) {
								fields.Description = fields.Description.replace("Crit on " + CritChance + "-20", "Crit on 18-20");
								v.CritChance = 18;
							} else if (!v.CritChance) {
								fields.Description += (fields.Description ? "; " : "") + "Crit on 18-20";
								v.CritChance = 18;
							};
						},
						"My weapon and unarmed strike attacks noww also score a Critical Hit on a to hit roll of 18.",
						18,
					],
				},
			},
			"subclassfeature18": {
				name: "Survivor",
				source: [["SRD24", 49], ["PHB24", 96]],
				minlevel: 18,
				description: desc([
					"***Defy Death***. I have Adv on Death saves and 18-20 on those saves count as a natural 20.",
					"***Heroic Rally***. If I'm Blooded and at 1+ HP at the start of my turn, I heal 5 + Con mod HP.",
				]),
			},
		},
	},

	"monk-open hand": {
		regExpSearch: /^(?=.*\bopen\b)(?=.*\bhand\b)((?=.*(monk|monastic))|(((?=.*martial)(?=.*(artist|arts)))|((?=.*spiritual)(?=.*warrior)))).*$/i,
		subname: "Warrior of the Open Hand",
		subnameShort: "Open Hand",
		source: [["SRD24", 52], ["PHB24", 107]],
		features: {
			"subclassfeature3": {
				name: "Open Hand Technique",
				source: [["SRD24", 52], ["PHB24", 107]],
				minlevel: 3,
				description: desc([
					"Whenever I hit a Flurry of Blows attack, I can impose one of the following effects.",
					" \u2022 ***Addle***. The target can't make Opportunity Attacks until the start of its next turn.",
					" \u2022 ***Push***. The target must make a Strength save or be pushed up to 15 ft away from me.",
					" \u2022 ***Topple***. The target must make a Dexterity save or have the Prone condition.",
				]),
			},
			"subclassfeature6": {
				name: "Wholeness of Body",
				source: [["SRD24", 52], ["PHB24", 107]],
				minlevel: 6,
				description: desc("As a Bonus Action, I can regain Hit Points equal to my martial die + my Wisdom modifier."),
				additional: levels.map(function (n) {
					var die = n < 5 ? 6 : n < 11 ? 8 : n < 17 ? 10 : 12;
					return "1d" + die + "+Wis mod";
				}),
				usages: "Wis mod per ",
				usagescalc: "event.value = Math.max(1, What('Wis Mod'));",
				recovery: "LR",
				action: [["bonus action", ""]],
			},
			"subclassfeature11": {
				name: "Fleet Step",
				source: [["SRD24", 52], ["PHB24", 107]],
				minlevel: 11,
				description: desc("When I take a Bonus Action that's not Step of the Wind, I can also Step of the Wind after."),
			},
			"subclassfeature17": {
				name: "Quivering Palm",
				source: [["SRD24", 52], ["PHB24", 107]],
				minlevel: 17,
				"quivering palm": {
					name: "Quivering Palm",
					extraname: "Open Hand 17",
					source: [["SRD24", 52], ["PHB24", 107]],
					description: desc([
						"When I hit a creature with an Unarmed Strike, I can expend 4 Focus Points to start lethal vibrations. These last for my Monk level in days, until I end them (no action), or do this again.",
						"I can end these if on the same plane, as an action or by forgoing one attack from my Attack action, to deal 10d12 Force damage to the target, who can make a Con save for half damage.",
					]),
					additional: levels.map(function (n) {
						return n < 17 ? "" : "4 Focus Points; lasts " + n + " days";
					}),
				},
				autoSelectExtrachoices: [{
					extrachoice: "quivering palm",
				}],
			},
		},
	},

	"paladin-devotion": {
		regExpSearch: /^(?=.*(devotion|obedience))((?=.*paladin)|((?=.*(exalted|sacred|holy|divine))(?=.*(knight|warrior|warlord|trooper)))).*$/i,
		subname: "Oath of Devotion",
		subnameShort: "Devotion",
		source: [["SRD24", 56], ["PHB24", 113]],
		features: {
			"subclassfeature3": {
				name: "Sacred Weapon",
				source: [["SRD24", 56], ["PHB24", 113]],
				minlevel: 3,
				description: desc([
					"When I take the Attack action, I can expend 1 CD to imbue a held Melee weapon.",
					"I add my " + (typePF ? "Charisma" : "Cha") + " modifier (min +1) to attacks with it, I can have it deal Radiant or its normal damage on each hit, and it emits Bright Light in a 20-ft radius and Dim Light 20 ft beyond that.",
					"This lasts for 10 " + (typePF ? "minutes" : "min") + " or until I end it (no action), use this again, or drop the weapon.",
				], typePF ? false : " ", "\n"),
				additional: "1 Channel Divinity",
				calcChanges: {
					atkCalc: [
						function (fields, v, output) {
							if (v.isMeleeWeapon && /^(?=.*sacred)(?=.*weapon).*$|\(SW\)|\[SW\]/i.test(v.WeaponTextName)) {
								output.extraHit += What("Cha Mod");
							};
						},
						'Add the text "Sacred Weapon", "(SW)", or "[SW]" to the name of a Melee weapon to have my Charisma modifier added to its To Hit.',
					],
				},
				spellcastingExtra: ["protection from evil and good", "shield of faith", "aid", "zone of truth", "beacon of hope", "dispel magic", "freedom of movement", "guardian of faith", "commune", "flame strike"],
				toNotesPage: [
					{
						name: "Tenets of the Oath of Devotion", // needs to start with "Tenets of the Oath"
						origin: "",
						note: [
							"This oath binds Paladins to the ideals of justice and order with the following tenets.",
							" \u2022 Let your word be your promise.",
							" \u2022 Protect the weak and never fear to act.",
							" \u2022 Let your honorable deeds be an example.",
						],
					},
					GenericClassFeatures["paladin's oath"].toNotesPage,
				],
			},
			"subclassfeature7": {
				name: "Aura of Devotion",
				source: [["SRD24", 56], ["PHB24", 114]],
				minlevel: 7,
				description: desc("While within my Aura of Protection, my allies and I have Immunity to being Charmed."),
				savetxt: { immune: ["Charmed"] },
			},
			"subclassfeature15": {
				name: "Smite of Protection",
				source: [["SRD24", 57], ["PHB24", 114]],
				minlevel: 15,
				description: desc("After I cast Divine Smite, allies and I " + (typePF ? "within" : "in") + " my Aura have Half Cover until my next turn starts."),
				spellChanges: {
					"divine smite": {
						description: "Cast on melee wea hit; +2d8+1d8/SL Radiant dmg; Fiends/Undead +1d8 dmg; aura \xBD Cover till SoT",
						descriptionShorter: "On melee wea hit; +2d8+1d8/SL Radiant dmg; Fiends/Undead +1d8 dmg; aura \xBD Cover till SoT",
						changes: "Whenever I cast *Divine Smite*, my Aura of Protection grants Half Cover to my allies and myself until the start of my next turn.",
					},
				},
			},
			"subclassfeature20": {
				name: "Holy Nimbus",
				source: [["SRD24", 57], ["PHB24", 114]],
				minlevel: 20,
				description: desc([
					"As a Bonus Action, I can give my Aura of Protection these benefits for 10 minutes.",
					" \u2022 ***Holy Ward***. I have Advantage on saving throws I'm forced to make by a Fiend or Undead.",
					" \u2022 ***Radiant Damage*** (Cha mod + Prof Bonus) is dealt to enemies starting " + (typePF ? "their" : "its") + " turn in the aura.",
					" \u2022 ***Sunlight***. The aura is filled with Bright Light that is sunlight.",
					"I can end it for free. I can expend a level 5 spell slot (SS 5) to restore use of this feature.",
				]),
				recovery: "Long Rest",
				usages: 1,
				altResource: "SS 5",
				action: [["bonus action", ""]],
			},
		},
	},

	"ranger-hunter": {
		regExpSearch: /^(?!.*(monster|barbarian|bard|cleric|druid|fighter|monk|paladin|rogue|sorcerer|warlock|wizard))(?=.*(hunter|huntress|hunts(wo)?m(e|a)n)).*$/i,
		subname: "Hunter",
		fullname: "Hunter",
		source: [["SRD24", 61], ["PHB24", 127]],
		features: {
			"subclassfeature3": {
				name: "Hunter's Lore",
				source: [["SRD24", 61], ["PHB24", 127]],
				minlevel: 3,
				description: desc("I know the Immunities, Resistances, and Vulnerabilities of the target of my Hunter's Mark."),
			},
			"subclassfeature3.1": {
				name: "Hunter's Prey",
				source: [["SRD24", 61], ["PHB24", 127]],
				minlevel: 3,
				description: desc([
					"I gain one of the following features and can change my pick whenever I finish a Short Rest.",
					" \u2610 ***Colossus Slayer***. Once per turn when I hit a creature with a weapon, I can have the weapon deal it +1d8 damage if it's not at full HP.",
					" \u2610 ***Horde Breaker***. Once per turn when I attack with a weapon, I can make an extra attack with it against another within range and 5 ft of the first, that I didn't attack this turn.",
				]),
			},
			"subclassfeature7": {
				name: "Defensive Tactics",
				source: [["SRD24", 61], ["PHB24", 127]],
				minlevel: 7,
				description: desc([
					"I gain one of the following features and can change my pick whenever I finish a Short Rest.",
					" \u2610 ***Escape the Horde***. Opportunity Attacks have Disadvantage against me.",
					" \u2610 ***Multiattack Defense***. When a creature hits me with an attack, it has Disadvantage on further attacks against me this turn.",
				]),
			},
			"subclassfeature11": {
				name: "Superior Hunter's Prey",
				source: [["SRD24", 61], ["PHB24", 127]],
				minlevel: 11,
				description: desc("Once per turn when I deal damage to a creature marked by my Hunter's Mark, I can also deal the spell's extra damage to a different creature that I can see within 30 ft of the first."),
			},
			"subclassfeature15": {
				name: "Superior Hunter's Defense",
				source: [["SRD24", 61], ["PHB24", 127]],
				minlevel: 15,
				description: desc("As a Reaction when I take damage, I can gain Resistance to that type until my turn ends."),
				action: [["reaction", ""]],
			},
		},
	},

	"rogue-thief": {
		regExpSearch: /^(?!.*(barbarian|bard|cleric|druid|fighter|monk|paladin|ranger|sorcerer|warlock|wizard))(?=.*(thief|burglar)).*$/i,
		subname: "Thief",
		fullname: "Thief",
		source: [["SRD24", 64], ["PHB24", 137]],
		features: {
			"subclassfeature3": {
				name: "Fast Hands",
				source: [["SRD24", 64], ["PHB24", 137]],
				minlevel: 3,
				description: desc("As a Bonus Action, I can ***Use an Object***: take the Utilize action, or take the Magic action to activate a magic item requiring that action. As a Bonus Action, I can make a Dexterity (***Sleight of Hand***) check to pick a lock or disarm a trap with Thieves' Tools, or pick a pocket."),
				action: [["bonus action", ""]],
			},
			"subclassfeature3.1": {
				name: "Second-Story Work",
				source: [["SRD24", 64], ["PHB24", 137]],
				minlevel: 3,
				description: desc("I gain a Climb Speed equal to my Speed. I can determine my jump distance using Dexterity."),
				speed: { climb: { spd: "walk", enc: "walk" } },
			},
			"subclassfeature9": {
				name: "Supreme Sneak",
				source: [["SRD24", 64], ["PHB24", 137]],
				minlevel: 9,
				description: " [extra Cunning Strike option]",
				"stealth attack": {
					name: "Stealth Attack",
					extraname: "Cunning Strike",
					source: [["SRD24", 63], ["PHB24", 131]],
					description: desc("If I have the Hide action's Invisible condition, this attack doesn't end it if I end the turn behind Three-Quarters Cover or Total Cover."),
					additional: "1d6 cost",
				},
				autoSelectExtrachoices: [{
					extrachoice: "stealth attack",
				}],
			},
			"subclassfeature13": {
				name: "Use Magic Device",
				source: [["SRD24", 64], ["PHB24", 137]],
				minlevel: 13,
				description: desc([
					"I can have ***Attunement*** with up to four magic items at once.",
					"When I use a magic item property with ***Charges***, on a roll of 6 on 1d6 none are expended.",
					"I can use ***Spell Scrolls*** with Intelligence as my spellcasting ability. If the spell is 2nd-level or higher, I need to make an Int (Arcana) check (DC 10 + spell level) or the scroll disintegrates.",
				]),
			},
			"subclassfeature17": {
				name: "Thief's Reflexes",
				source: [["SRD24", 64], ["PHB24", 137]],
				minlevel: 17,
				description: desc("I can take a second turn during the first round of any combat, at my Initiative minus 10."),
			},
		},
	},

	"sorcerer-draconic": {
		regExpSearch: /^(?=.*sorcerer)(?=.*(draconic|dragon)).*$/i,
		subname: "Draconic Sorcery",
		subnameShort: "Draconic",
		fullname: "Draconic Sorcerer",
		source: [["SRD24", 69], ["PHB24", 148]],
		features: {
			"subclassfeature3": {
				name: "Draconic Resilience",
				source: [["SRD24", 69], ["PHB24", 148]],
				minlevel: 3,
				description: desc([
					"When I am not wearing armor, my base AC is 10 + Dexterity modifier + Charisma modifier.",
					"My Hit Point maximum increases by an amount equal to my Sorcerer level.",
				]),
				calcChanges: {
					hp: function (totalHD) {
						if (classes.known.sorcerer) {
							return [classes.known.sorcerer.level, "Draconic Resilience (Sorcerer level)"];
						}
					},
				},
				armorOptions: [{
					regExpSearch: /^(?=.*(dragon|draconic))(?=.*(hide|skin|scales|resilience)).*$/i,
					name: "Draconic Resilience",
					source: [["SRD24", 69], ["PHB24", 148]],
					ac: "10+Cha",
					affectsWildShape: true,
					selectNow: true,
				}],
				spellcastingExtra: ["alter self", "chromatic orb", "command", "dragon's breath", "fear", "fly", "arcane eye", "charm monster", "legend lore", "summon dragon"],
				spellcastingExtraApplyNonconform: true,
			},
			"subclassfeature6": {
				name: "Elemental Affinity",
				source: [["SRD24", 70], ["PHB24", 148]],
				minlevel: 6,
				description: ' #[Select option with "Choose Feature"]#' + desc([
					'Choose a damage type using the "Choose Feature" button above.',
					"I gain resistance to and add my Charisma modifier to spells of the chosen damage type.",
				]),
				choices: ["Acid", "Cold", "Fire", "Lightning", "Poison"],
				"acid": {
					name: "Acid Elemental Affinity",
					description: desc("I gain resistance to Acid damage, and when I cast a spell that deals Acid damage, I can add my Charisma modifier to one damage roll of that spell."),
					dmgres: ["Acid"],
					calcChanges: {
						atkCalc: [
							function (fields, v, output) {
								if (v.isSpell && /acid/i.test(fields.Damage_Type)) {
									output.extraDmg += Number(What("Cha Mod"));
								};
							},
							"My spells that deal Acid damage get my Charisma modifier added to one roll of their damage.",
						],
						spellAdd: [
							function (spellKey, spellObj, spName) {
								if (!spellObj.psionic) return genericSpellDmgEdit(spellKey, spellObj, "acid", "Cha", true, true);
							},
							"My spells that deal Acid damage get my Charisma modifier added to one roll of their damage.",
						],
					},
				},
				"cold": {
					name: "Cold Elemental Affinity",
					description: desc("I gain resistance to Cold damage, and when I cast a spell that deals Cold damage, I can add my Charisma modifier to one damage roll of that spell."),
					dmgres: ["Cold"],
					calcChanges: {
						atkCalc: [
							function (fields, v, output) {
								if (v.isSpell && /cold/i.test(fields.Damage_Type)) {
									output.extraDmg += Number(What("Cha Mod"));
								};
							},
							"My spells that deal Cold damage get my Charisma modifier added to one roll of their damage.",
						],
						spellAdd: [
							function (spellKey, spellObj, spName) {
								if (!spellObj.psionic) return genericSpellDmgEdit(spellKey, spellObj, "cold", "Cha", true, true);
							},
							"My spells that deal Cold damage get my Charisma modifier added to one roll of their damage.",
						],
					},
				},
				"fire": {
					name: "Fire Elemental Affinity",
					description: desc("I gain resistance to Fire damage, and when I cast a spell that deals Fire damage, I can add my Charisma modifier to one damage roll of that spell."),
					dmgres: ["Fire"],
					calcChanges: {
						atkCalc: [
							function (fields, v, output) {
								if (v.isSpell && /fire/i.test(fields.Damage_Type)) {
									output.extraDmg += Number(What("Cha Mod"));
								};
							},
							"My spells that deal Fire damage get my Charisma modifier added to one roll of their damage.",
						],
						spellAdd: [
							function (spellKey, spellObj, spName) {
								if (!spellObj.psionic) return genericSpellDmgEdit(spellKey, spellObj, "fire", "Cha", true, true);
							},
							"My spells that deal Fire damage get my Charisma modifier added to one roll of their damage.",
						],
					},
				},
				"lightning": {
					name: "Lightning Elemental Affinity",
					description: desc("I gain resistance to Lightning damage, and when I cast a spell that deals Lightning damage, I can add my Charisma modifier to one damage roll of that spell."),
					dmgres: ["Lightning"],
					calcChanges: {
						atkCalc: [
							function (fields, v, output) {
								if (v.isSpell && /lightn(ing|\.)/i.test(fields.Damage_Type)) {
									output.extraDmg += Number(What("Cha Mod"));
								};
							},
							"My spells that deal Lightning damage get my Charisma modifier added to one roll of their damage.",
						],
						spellAdd: [
							function (spellKey, spellObj, spName) {
								if (!spellObj.psionic) return genericSpellDmgEdit(spellKey, spellObj, "lightn\\.?|lightning", "Cha", true, true);
							},
							"My spells that deal Lightning damage get my Charisma modifier added to one roll of their damage.",
						],
					},
				},
				"poison": {
					name: "Poison Elemental Affinity",
					description: desc("I gain resistance to Poison damage, and when I cast a spell that deals Poison damage, I can add my Charisma modifier to one damage roll of that spell."),
					dmgres: ["Poison"],
					calcChanges: {
						atkCalc: [
							function (fields, v, output) {
								if (v.isSpell && /poison/i.test(fields.Damage_Type)) {
									output.extraDmg += Number(What("Cha Mod"));
								};
							},
							"My spells that deal Poison damage get my Charisma modifier added to one roll of their damage.",
						],
						spellAdd: [
							function (spellKey, spellObj, spName) {
								if (!spellObj.psionic) return genericSpellDmgEdit(spellKey, spellObj, "poison", "Cha", true, true);
							},
							"My spells that deal Poison damage get my Charisma modifier added to one roll of their damage.",
						],
					},
				},
			},
			"subclassfeature14": {
				name: "Dragon Wings",
				source: [["SRD24", 70], ["PHB24", 148]],
				minlevel: 14,
				description: desc("As a Bonus Action, I can gain wings on my back that give me 60 ft Fly speed for 1 hour or until I dismiss them (no action). I can expend 3 Sorcery Points to restore use of this feature."),
				action: [["bonus action", ""]],
				usages: 1,
				recovery: "Long Rest",
				altResource: "3 SP",
			},
			"subclassfeature18": {
				name: "Dragon Companion",
				source: [["SRD24", 70], ["PHB24", 149]],
				minlevel: 18,
				description: desc("I don't require a Material component to cast Summon Dragon and can change its duration to be 1 minute (no Concentration). Once per Long Rest, I can cast it without a spell slot."),
				spellChanges: {
					"summon dragon": {
						components: "V,S",
						compMaterial: "",
						duration: "1m | Conc, 1h",
						description: "Chosen Draconic Spirit; obeys verbal commands; takes turn after mine; vanishes at 0 HP; see Book",
						firstCol: "oncelr+markedbox",
						changes: "I don't require a Material component to cast *Summon Dragon*.\n \u2022 When I cast *Summon Dragon*, I can modify it so that it doesn't require Concentration, but then its duration becomes 1 minute for that casting.",
					},
				},
			},
		},
	},

	"warlock-fiend": {
		regExpSearch: /^(?=.*(fiend|devil|demon|daemon|hell|abyss))(?=.*warlock).*$/i,
		subname: "Fiend Patron",
		source: [["SRD24", 76], ["PHB24", 161]],
		features: {
			"subclassfeature3": {
				name: "Dark One's Blessing",
				source: [["SRD24", 76], ["PHB24", 161]],
				minlevel: 3,
				description: desc("When I reduce an enemy to 0 Hit Points or another reduces an enemy within 10 ft of me" + (typePF ? "\n" : " ") + "to 0 HP, I gain Temporary Hit Points equal to my Charisma modifier plus my Warlock level."),
				additional: levels.map(function (n) {
					return n + " + Cha mod Temp HP";
				}),
				spellcastingExtra: ["burning hands", "command", "scorching ray", "suggestion", "fireball", "stinking cloud", "fire shield", "wall of fire", "geas", "insect plague"],
				spellcastingExtraApplyNonconform: true,
			},
			"subclassfeature6": {
				name: "Dark One's Own Luck",
				source: [["SRD24", 76], ["PHB24", 162]],
				minlevel: 6,
				description: desc("When I make an ability check or save, I can add +1d10 after the d20 roll, before its effects."),
				recovery: "Long Rest",
				usages: typePF ? "Cha modifier per " : "Charisma modifier per ",
				usagescalc: "event.value = Math.max(1, What('Cha Mod'));",
			},
			"subclassfeature10": {
				name: "Fiendish Resilience",
				source: [["SRD24", 76], ["PHB24", 162]],
				minlevel: 10,
				description: desc("After a Rest, I can gain Resistance to a chosen damage type (not Force) until I do this again."),
				additional: "After a Short or Long Rest",
			},
			"subclassfeature14": {
				name: "Hurl Through Hell",
				source: [["SRD24", 76], ["PHB24", 162]],
				minlevel: 14,
				description: desc("Once per turn when I hit a creature with an attack roll, I can try to move it to the Lower Planes. It must make a Charisma save or disappear, take 8d10 Psychic damage if it isn't a Fiend, and be Incapacitated until my next turn ends, when it returns in the same or closest empty spot. I can expend a Pact Magic spell slot (PSS) to restore use of this feature."),
				recovery: "Long Rest",
				usages: 1,
				altResource: "PSS",
			},
		},
	},

	"wizard-evoker": {
		regExpSearch: /(evocation|evocer|evoker)/i,
		subname: "Evoker",
		fullname: "Evoker",
		source: [["SRD24", 82], ["PHB24", 174]],
		features: {
			"subclassfeature3": {
				name: "Evocation Savant",
				source: [["SRD24", 82], ["PHB24", 174]],
				minlevel: 3,
				description: desc("I add two Wizard Evocation spells, up to level 2, to my spellbook. Whenever I gain access to a new level of spell slots in this class, I can add one Wizard Evocation spell to my spellbook."),
			},
			"subclassfeature3.1": {
				name: "Potent Cantrip",
				source: [["SRD24", 82], ["PHB24", 174]],
				minlevel: 3,
				description: desc("My damaging cantrips still deal half damage when I miss or the target successfully saves."),
				calcChanges: {
					atkAdd: [
						function (fields, v) {
							if (v.isSpell && v.thisWeapon[3]) {
								if (v.isDC && SpellsList[v.thisWeapon[3]].save) {
									fields.Description = fields.Description.replace(/save to avoid/ , "save for half damage").replace(/ success - no( damage|thing)/ , "success - half damage");
								} else if (!v.isWeapon) {
									fields.Description += (fields.Description ? "; " : "") + "Half damage on miss";
								}
							};
						},
						"My cantrips still do half damage on a miss or a successful saving throw, but none of their other effects.",
					],
					spellAdd: [
						function (spellKey, spellObj, spName) {
							if (spellObj.psionic || spellObj.level || /self/i.test(spellObj.range) || !/[^-]\d+d\d+.*dmg/.test(spellObj.description)) return;
							var useSpellDescr = spellObj.genericSpellDmgEdit ? spellObj.description : getSpellShortDescription(spellKey, spellObj);
							var remSpellDescr = useSpellDescr;
							useSpellDescr = useSpellDescr.replace(/(at )?CL ?5(, |\/)11(, and |, \x26 |, |\/)17/i, "CL 5,11,17").replace(/\+1(d\d+) CL/i, "+$1 CL");
							if (spellObj.save) {
								useSpellDescr = useSpellDescr.replace("save or ", "").replace(/(; \+d\d+ CL.*$|$)/, "; save half$1");
							} else if (/atk|attack/i.test(spellObj.description)) {
								useSpellDescr = useSpellDescr.replace(/attacks?/ig, "atk").replace(/(; \+d\d+ CL.*$|$)/, "; miss half$1");
							} else {
								return; // neither save nor an attack cantrip
							}
							switch (spellKey) {
								// Legacy content
								case "lightning lure":
									useSpellDescr = useSpellDescr.replace("Lightning", "Lightn.").replace("pulled", "pull");
								// Extra effect, so make it "save/miss half only" and make space for addition
								case "starry wisp":
									useSpellDescr = useSpellDescr.replace("Rngd spell atk", "Spell atk").replace("EoT emits", "EoT").replace(/-(ft|m) dim light/i, "$1 dim");
									if (spellKey === "starry wisp" && useSpellDescr.indexOf("CL 5,11,17") !== -1) {
										useSpellDescr = useSpellDescr.replace("atk for", "atk");
									}
								case "chill touch":
									useSpellDescr = useSpellDescr.replace("regain HP", "heal HP");
								case "ray of frost":
									useSpellDescr = useSpellDescr.replace("speed", "spd");
								case "thorn whip":
									if (spellKey === "thorn whip" && /d6 CL 5/.test(useSpellDescr)) {
										useSpellDescr = useSpellDescr.replace("up to ", "\u2264");
									}
								case "shocking grasp":
									useSpellDescr = useSpellDescr.replace("it no opportunity", "no oppor. ");
								case "vicious mockery":
								case "mind sliver":
									useSpellDescr = useSpellDescr.replace(/(save|miss) half/, "$1 half only");
									break;
								// Too long string
								case "sorcerous burst":
									useSpellDescr = useSpellDescr.replace("Acid/Cold/Fire/Lightn./Pois./Psych/Thndr", "elemental/Poison/Psychic").replace("CL 5,11,17", "CL*");
									break;
							}
							if (remSpellDescr !== useSpellDescr) {
								spellObj.description = useSpellDescr;
								return true;
							}
						},
						"My cantrips still do half damage on a miss or a successful saving throw, but none of their other effects.",
					],
				},
			},
			"subclassfeature6": {
				name: "Sculpt Spells",
				source: [["SRD24", 82], ["PHB24", 174]],
				minlevel: 6,
				description: desc("If I cast an evocation spell affecting others that I can see, I can choose a number of them to protect equal to 1 + the spell's level. They automatically succeed on their saves vs the spell and take no damage if the spell would normally deal half damage on a successful save."),
			},
			"subclassfeature10": {
				name: "Empowered Evocation",
				source: [["SRD24", 82], ["PHB24", 174]],
				minlevel: 10,
				description: desc("I can add my Intelligence modifier to one damage roll of any Wizard Evocation spell I cast."),
				calcChanges: {
					atkCalc: [
						function (fields, v, output) {
							if (v.thisWeapon[4].indexOf("wizard") !== -1 && SpellsList[v.thisWeapon[3]] && SpellsList[v.thisWeapon[3]].school === "Evoc") {
								output.extraDmg += What("Int Mod");
							};
						},
						"I add my Intelligence modifier to a single damage roll of any wizard evocation spell I cast.",
					],
					spellAdd: [
						function (spellKey, spellObj, spName) {
							if (spName.indexOf("wizard") !== -1 && !spellObj.psionic && spellObj.school === "Evoc") return genericSpellDmgEdit(spellKey, spellObj, "\\w+\\.?", "Int", true);
						},
						"I add my Intelligence modifier to a single damage roll of any wizard evocation spell I cast.",
					],
				},
			},
			"subclassfeature14": {
				name: "Overchannel",
				source: [["SRD24", 82], ["PHB24", 174]],
				minlevel: 14,
				description: desc("When I cast a Wizard spell using a level 1-5 spell slot, I can have it deal maximum damage on the turn that I cast it. From the second time onwards that I do this after a Long Rest, I suffer 1d12 per attempt per spell slot level in Necrotic damage (e.g. 3rd attempt = 3d12 per spell slot level). This damage ignores Resistance and Immunity."),
				extraLimitedFeatures: [{
					name: "Overchannel",
					recovery: "Long Rest",
					usages: 1,
					usagescalc: "var FieldNmbr = parseFloat(event.target.name.slice(-2)); var usages = Number(What('Limited Feature Used ' + FieldNmbr)); event.value = !usages ? '' : (usages+1) + 'd12';",
				}],
			},
		},
	},
};
