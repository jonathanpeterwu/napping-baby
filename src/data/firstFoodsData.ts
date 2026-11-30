export interface StarterFood {
  id: string;
  name: string;
  category: 'Iron-Rich' | 'Produce' | 'Healthy Fat' | 'Grain / Dairy';
  allergen?: string; // Top-9 US allergen name if applicable
  ironRich: boolean;
  serve6m: string;
  serve9m: string;
}

export const TOP_9_ALLERGENS = [
  'Peanut',
  'Egg',
  'Dairy',
  'Wheat',
  'Soy',
  'Sesame',
  'Fish',
  'Tree Nut',
  'Shellfish'
] as const;

export const FIRST_FOODS: StarterFood[] = [
  { id: 'avocado', name: 'Avocado', category: 'Healthy Fat', ironRich: false, serve6m: 'Ripe spear rolled in hemp/oatmeal for grip, or mashed', serve9m: 'Small soft bite-sized cubes' },
  { id: 'oats', name: 'Iron-Fortified Oats', category: 'Iron-Rich', ironRich: true, serve6m: 'Pre-loaded spoon thinned with breastmilk/formula', serve9m: 'Thicker oatmeal or soft oat strips' },
  { id: 'lentils', name: 'Red Lentils', category: 'Iron-Rich', ironRich: true, serve6m: 'Soft mashed scoop with olive oil + vitamin C (lemon/tomato)', serve9m: 'Thick spoonable mash or soft lentil patties' },
  { id: 'sweet-potato', name: 'Sweet Potato', category: 'Produce', ironRich: false, serve6m: 'Steamed tender wedge (finger-sized) or smooth puree', serve9m: 'Soft roasted bite-sized cubes' },
  { id: 'egg', name: 'Egg (Well-Cooked)', category: 'Iron-Rich', allergen: 'Egg', ironRich: true, serve6m: 'Wide omelet strip cooked fully through (early allergen intro)', serve9m: 'Soft scrambled bite-sized pieces' },
  { id: 'peanut', name: 'Peanut Butter (Thinned)', category: 'Healthy Fat', allergen: 'Peanut', ironRich: false, serve6m: '1 tsp smooth peanut butter thinned with warm water/oatmeal (never thick globs)', serve9m: 'Thinly spread on toast strips or swirled in yogurt' },
  { id: 'yogurt', name: 'Plain Full-Fat Greek Yogurt', category: 'Grain / Dairy', allergen: 'Dairy', ironRich: false, serve6m: 'Pre-loaded spoon (unsweetened, cultured dairy is fine before 12m)', serve9m: 'Mixed with mashed berries or chia' },
  { id: 'salmon', name: 'Wild Salmon (Flaked)', category: 'Iron-Rich', allergen: 'Fish', ironRich: true, serve6m: 'Boneless soft flaked pieces or mashed with avocado', serve9m: 'Flaked bite-sized pieces (rich in DHA)' },
  { id: 'banana', name: 'Banana', category: 'Produce', ironRich: false, serve6m: 'Spear split naturally into 3 lengthwise segments or mashed', serve9m: 'Small soft half-moons' },
  { id: 'broccoli', name: 'Steamed Broccoli', category: 'Produce', ironRich: false, serve6m: 'Large steamed floret with handle (tender enough to squish between fingers)', serve9m: 'Finely chopped tender florets' },
  { id: 'tahini', name: 'Sesame Tahini (Thinned)', category: 'Healthy Fat', allergen: 'Sesame', ironRich: true, serve6m: 'Thinned into warm puree or hummus (early sesame exposure)', serve9m: 'Drizzled over soft roasted veggies' },
  { id: 'tofu', name: 'Soft / Firm Tofu', category: 'Iron-Rich', allergen: 'Soy', ironRich: true, serve6m: '2-finger-wide tender strips dusted with nutritional yeast', serve9m: 'Small bite-sized cubes' },
  { id: 'toast-wheat', name: 'Whole-Wheat Toast Strip', category: 'Grain / Dairy', allergen: 'Wheat', ironRich: false, serve6m: 'Lightly toasted 2-finger strip with thin avocado or ricotta', serve9m: 'Small soft toast squares' },
  { id: 'almond', name: 'Almond Butter (Thinned)', category: 'Healthy Fat', allergen: 'Tree Nut', ironRich: false, serve6m: 'Thinned smoothly into warm oats or mashed banana', serve9m: 'Thin spread on soft pancakes or toast' },
  { id: 'beef', name: 'Slow-Cooked Shredded Beef', category: 'Iron-Rich', ironRich: true, serve6m: 'Very tender finely minced/mashed in broth (high heme iron)', serve9m: 'Moist tender shreds or soft meatball bits' },
  { id: 'shrimp', name: 'Finely Minced Shrimp', category: 'Iron-Rich', allergen: 'Shellfish', ironRich: true, serve6m: 'Finely chopped/blended into soft mash (never whole rubbery rounds)', serve9m: 'Finely minced in soft patties or pasta' }
];
