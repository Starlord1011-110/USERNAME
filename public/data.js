const LISTS = {
  pretrip: {
    nav: 'Pre-trip',
    title: 'Before you leave home',
    description: 'Take care of the preparations so you can enjoy the drive.',
    icon: 'calendar',
    doneTitle: 'You’re ready for the road.',
    doneText: 'All your pre-trip preparations are complete.'
  },
  packing: {
    nav: 'Packing',
    title: 'Camping essentials',
    description: 'Check off each item as you pack it into the vehicle.',
    icon: 'backpack',
    doneTitle: 'Everything is packed.',
    doneText: 'You have all the essentials on your packing list.'
  },
  arrival: {
    nav: 'Arrival',
    title: 'Set up camp',
    description: 'Follow these steps from check-in to a ready campsite.',
    icon: 'tent',
    sequential: true,
    doneTitle: 'Camp is ready.',
    doneText: 'Settle in and enjoy your time outdoors.'
  },
  departure: {
    nav: 'Departure',
    title: 'Break camp and head home',
    description: 'Pack up step by step and leave the campsite as you found it.',
    icon: 'compass',
    sequential: true,
    doneTitle: 'You’re ready to head home.',
    doneText: 'The campsite is packed up. Have a safe drive.'
  }
};

const CAMPING_TYPES = {
  tent: 'Tent camping',
  rv: 'RV or camper',
  car: 'Car camping'
};

function createDefaultState() {
  const lists = {};
  function add(list, entries) {
    lists[list] = entries.map((entry, index) => ({
      id: `${list}-${index + 1}`,
      text: entry[0],
      detail: entry[1] || '',
      category: entry[2] || '',
      types: entry[3] || [],
      done: false
    }));
  }

  add('pretrip', [
    ['Confirm your reservation', 'Save the confirmation, campsite number, gate code, and check-in time offline.'],
    ['Check the weather and campground alerts', 'Look up fire restrictions, road closures, and seasonal conditions.'],
    ['Plan your route and download offline maps', 'Download maps while you still have a reliable internet connection.'],
    ['Inspect and test your camping gear', 'Check that your shelter, stove, and lights are in working order.'],
    ['Check the vehicle', 'Check tires, fluids, lights, and the spare tire, and fill up on fuel.'],
    ['Prepare the RV or camper for travel', 'Check trailer tires, hitch, safety chains, propane, and holding tanks.', '', ['rv']],
    ['Charge devices and spare batteries', 'Charge phones, headlamps, lanterns, and power banks.'],
    ['Pack food and chill the cooler', 'Pack perishable food last, just before leaving.'],
    ['Share your itinerary', 'Tell someone where you’re going and when you expect to return.'],
    ['Load and secure the vehicle', 'Put gear you’ll need first where you can reach it easily.'],
    ['Secure your home', 'Turn off appliances, close windows, lock doors, and arrange care for pets or plants.']
  ]);

  const essentials = 'Essentials & safety';
  const shelter = 'Shelter & sleep';
  const food = 'Food & cooking';
  const personal = 'Clothing & personal care';
  const campsite = 'Campsite gear';

  add('packing', [
    ['ID, wallet, and reservation details', 'Include permits, park passes, and insurance information.', essentials],
    ['Car keys and house keys', '', essentials],
    ['Phone, chargers, and power bank', '', essentials],
    ['First aid kit and medications', 'Bring any prescriptions and personal medical supplies.', essentials],
    ['Drinking water', 'Plan for about one gallon per person per day, plus extra for cooking and pets.', essentials],
    ['Headlamps, flashlights, and spare batteries', '', essentials],
    ['Sunscreen and insect repellent', '', essentials],
    ['Fire extinguisher', '', essentials],
    ['Tent, stakes, poles, and rainfly', 'Include the groundsheet and a mallet.', shelter, ['tent']],
    ['Sleeping pads or air mattress', 'Include a pump if you use an air mattress.', shelter, ['tent', 'car']],
    ['Sleeping bags and pillows', '', shelter, ['tent', 'car']],
    ['Bedding and pillows', '', shelter, ['rv']],
    ['RV keys and wheel chocks', '', shelter, ['rv']],
    ['Leveling blocks', '', shelter, ['rv']],
    ['Drinking-water hose and electrical adapter', '', shelter, ['rv']],
    ['Sewer hose and disposable gloves', '', shelter, ['rv']],
    ['Meals and snacks', 'Bring an extra meal in case your plans change.', food],
    ['Cooler and ice', '', food],
    ['Camp stove, fuel, and lighter', '', food],
    ['Cookware, utensils, and dishes', '', food],
    ['Water bottles', '', food],
    ['Dish soap, sponge, and dish towels', '', food],
    ['Weather-appropriate clothing', 'Pack layers, rain gear, and an extra set of clothes.', personal],
    ['Comfortable outdoor shoes', '', personal],
    ['Toiletries and toilet paper', '', personal],
    ['Hand sanitizer and towels', '', personal],
    ['Camp chairs', '', campsite],
    ['Trash bags', '', campsite],
    ['Multi-tool and basic repair supplies', '', campsite]
  ]);

  add('arrival', [
    ['Check in at the campground', 'Get your site assignment and confirm checkout time, quiet hours, and fire rules.'],
    ['Find and inspect your campsite', 'Look for hazards such as dead branches, uneven ground, or areas where water collects.'],
    ['Park and set the parking brake', 'Keep the vehicle in the designated parking area.'],
    ['Chock the wheels and level the camper', 'Follow your camper’s setup instructions for unhitching, leveling, and lowering stabilizers.', '', ['rv']],
    ['Connect campground utilities', 'Connect electricity, water, and sewer as needed, and check for leaks.', '', ['rv']],
    ['Clear and prepare the tent area', 'Remove small rocks and sticks, then lay down the groundsheet.' , '', ['tent']],
    ['Pitch the tent and attach the rainfly', 'Stake down the tent and secure the guy lines.' , '', ['tent']],
    ['Set up your sleeping area', 'Lay out bedding and put a headlamp within reach.'],
    ['Set up the cooking and seating area', 'Arrange the stove on a stable surface and set out chairs.'],
    ['Store food and scented items securely', 'Use a bear locker or follow the campground’s food-storage rules.'],
    ['Locate campground facilities', 'Find restrooms, drinking water, trash disposal, and the camp host.'],
    ['Set out lights and do a final safety check', 'Make sure walkways are clear and everyone knows where the lights are.']
  ]);

  add('departure', [
    ['Confirm checkout time', 'Check the weather and your route home before packing up.'],
    ['Extinguish the campfire', 'Douse the fire with water, stir the ashes, and repeat until everything is cold to the touch.'],
    ['Turn off the stove and secure fuel', 'Let cooking equipment cool before packing it.'],
    ['Pack food and the cooler', 'Seal food and keep cold items chilled for the trip.'],
    ['Gather personal belongings', 'Check under tables, inside pockets, and around the sleeping area.'],
    ['Pack bedding and sleeping gear', '', '', ['tent', 'car']],
    ['Pack chairs and cooking gear', ''],
    ['Take down and pack the tent', 'Collect all stakes and poles. Dry the tent once you get home if it is wet.', '', ['tent']],
    ['Disconnect and store utilities', 'Disconnect water, electricity, and sewer, and cap all connections.', '', ['rv']],
    ['Secure the camper for travel', 'Retract the awning, slides, and steps; close windows and cabinets; raise stabilizers and check the hitch.', '', ['rv']],
    ['Load and secure the vehicle', 'Make sure luggage is secure and doors and windows are closed.'],
    ['Collect and dispose of trash', 'Use designated disposal areas or take your trash with you.'],
    ['Walk the campsite one last time', 'Look for forgotten belongings and leave the site clean.'],
    ['Check passengers, pets, and essentials', 'Make sure everyone is present and you have your keys, phone, and wallet.'],
    ['Remove wheel chocks and check out', 'Return any campground equipment and check out as instructed.', '', ['rv']]
  ]);

  return {
    version: 1,
    tripName: 'My camping trip',
    campsite: '',
    notes: '',
    campingType: 'tent',
    activeList: 'pretrip',
    ordered: { arrival: true, departure: true },
    lists
  };
}
