require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Restaurant = require('./models/Restaurant');
const MenuItem = require('./models/MenuItem');
const Order = require('./models/Order');
const Review = require('./models/Review');
const { calculateOrderTotals } = require('./utils/orderState');
const { recalculateRestaurantRating } = require('./controllers/reviewController');

const seedData = async () => {
  await connectDB();

  console.log('Clearing existing data...');
  await Promise.all([
    Review.deleteMany({}),
    Order.deleteMany({}),
    MenuItem.deleteMany({}),
    Restaurant.deleteMany({}),
    User.deleteMany({}),
  ]);

  console.log('Creating sample users...');
  const users = await User.create([
    {
      name: 'Aarav Sharma',
      email: 'customer@foodsy.dev',
      phone: '9876543210',
      password: 'password123',
      role: 'CUSTOMER',
      addresses: [
        {
          label: 'Home',
          street: '42 MG Road, Indiranagar',
          city: 'Bengaluru',
          pincode: '560038',
          isDefault: true,
          location: { type: 'Point', coordinates: [77.6408, 12.9784] },
        },
        {
          label: 'Office',
          street: '18 Outer Ring Road, Bellandur',
          city: 'Bengaluru',
          pincode: '560103',
          isDefault: false,
          location: { type: 'Point', coordinates: [77.6762, 12.926] },
        },
      ],
    },
    {
      name: 'Priya Nair',
      email: 'restaurant1@foodsy.dev',
      phone: '9876543211',
      password: 'password123',
      role: 'RESTAURANT',
    },
    {
      name: 'Rohan Kapoor',
      email: 'restaurant2@foodsy.dev',
      phone: '9876543212',
      password: 'password123',
      role: 'RESTAURANT',
    },
    {
      name: 'Vikram Singh',
      email: 'driver@foodsy.dev',
      phone: '9876543213',
      password: 'password123',
      role: 'DRIVER',
    },
    {
      name: 'Harsh',
      email: 'admin@foodsy.dev',
      phone: '9876543214',
      password: '123456',
      role: 'ADMIN',
    },
  ]);

  const customer = users[0];
  const owner1 = users[1];
  const owner2 = users[2];
  const driver = users[3];

  console.log('Creating sample restaurants...');
  const restaurants = await Restaurant.create([
    {
      owner: owner1._id,
      name: 'Spice Route Kitchen',
      description: 'Authentic North Indian curries, tandoor specials, and biryanis.',
      cuisines: ['North Indian', 'Biryani', 'Mughlai'],
      address: '12th Main, Indiranagar, Bengaluru',
      location: { type: 'Point', coordinates: [77.6387, 12.9719] },
      upiId: 'spiceroute@upi',
      image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800',
      prepTimeMins: 30,
      isOpen: true,
      isApproved: true,
      avgRating: 0,
      totalReviews: 0,
    },
    {
      owner: owner2._id,
      name: 'Napoli Woodfire Pizza',
      description: 'Hand-stretched sourdough pizzas, pastas, and Italian desserts.',
      cuisines: ['Italian', 'Pizza', 'Fast Food'],
      address: '80 Feet Road, Koramangala, Bengaluru',
      location: { type: 'Point', coordinates: [77.6245, 12.9352] },
      upiId: 'napolipizza@upi',
      image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800',
      prepTimeMins: 25,
      isOpen: true,
      isApproved: true,
      avgRating: 0,
      totalReviews: 0,
    },
    {
      owner: owner1._id,
      name: 'Green Bowl Express',
      description: 'Fresh wholesome bowls, salads, and cold-pressed juices.',
      cuisines: ['Healthy', 'Salads', 'Beverages'],
      address: 'Church Street, Bengaluru',
      location: { type: 'Point', coordinates: [77.6066, 12.9756] },
      upiId: 'greenbowl@upi',
      image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800',
      prepTimeMins: 20,
      isOpen: true,
      isApproved: true,
      avgRating: 0,
      totalReviews: 0,
    },
    {
      owner: owner2._id,
      name: 'Bombay Burger Co.',
      description: 'Juicy smash burgers, crispy fries, and thick shakes.',
      cuisines: ['Burgers', 'Fast Food', 'Beverages'],
      address: 'HSR Layout Sector 2, Bengaluru',
      location: { type: 'Point', coordinates: [77.6412, 12.9121] },
      upiId: 'bombayburger@upi',
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800',
      prepTimeMins: 22,
      isOpen: true,
      isApproved: false,
      avgRating: 0,
      totalReviews: 0,
    },
  ]);

  console.log('Creating sample menu items...');
  const menuItems = await MenuItem.insertMany([
    // Spice Route Kitchen
    {
      restaurant: restaurants[0]._id,
      name: 'Paneer Tikka',
      description: 'Char-grilled cottage cheese cubes marinated in spiced yogurt.',
      category: 'Starters',
      price: 240,
      isVeg: true,
      isAvailable: true,
    },
    {
      restaurant: restaurants[0]._id,
      name: 'Butter Chicken',
      description: 'Tender tandoori chicken simmered in rich tomato-butter gravy.',
      category: 'Main Course',
      price: 340,
      isVeg: false,
      isAvailable: true,
    },
    {
      restaurant: restaurants[0]._id,
      name: 'Hyderabadi Chicken Dum Biryani',
      description: 'Fragrant basmati rice slow-cooked with spiced chicken and saffron.',
      category: 'Main Course',
      price: 320,
      isVeg: false,
      isAvailable: true,
    },
    {
      restaurant: restaurants[0]._id,
      name: 'Mango Lassi',
      description: 'Chilled sweet yogurt drink blended with Alphonso mango.',
      category: 'Beverages',
      price: 110,
      isVeg: true,
      isAvailable: true,
    },

    // Napoli Woodfire Pizza
    {
      restaurant: restaurants[1]._id,
      name: 'Garlic Bread with Mozzarella',
      description: 'Toasted herb baguette topped with melted mozzarella.',
      category: 'Starters',
      price: 160,
      isVeg: true,
      isAvailable: true,
    },
    {
      restaurant: restaurants[1]._id,
      name: 'Margherita Pizza',
      description: 'San Marzano tomato sauce, fresh basil, and buffalo mozzarella.',
      category: 'Main Course',
      price: 299,
      isVeg: true,
      isAvailable: true,
    },
    {
      restaurant: restaurants[1]._id,
      name: 'Pepperoni Pizza',
      description: 'Classic crispy pepperoni with mozzarella and oregano.',
      category: 'Main Course',
      price: 399,
      isVeg: false,
      isAvailable: true,
    },
    {
      restaurant: restaurants[1]._id,
      name: 'Classic Tiramisu',
      description: 'Espresso-soaked ladyfingers layered with mascarpone cream.',
      category: 'Desserts',
      price: 220,
      isVeg: true,
      isAvailable: true,
    },

    // Green Bowl Express
    {
      restaurant: restaurants[2]._id,
      name: 'Mediterranean Quinoa Bowl',
      description: 'Quinoa, roasted chickpeas, hummus, cucumber, and feta.',
      category: 'Main Course',
      price: 280,
      isVeg: true,
      isAvailable: true,
    },
    {
      restaurant: restaurants[2]._id,
      name: 'Grilled Chicken Caesar Salad',
      description: 'Romaine lettuce, herb-grilled chicken, parmesan, and croutons.',
      category: 'Main Course',
      price: 310,
      isVeg: false,
      isAvailable: true,
    },
    {
      restaurant: restaurants[2]._id,
      name: 'Cold-Pressed Watermelon Mint',
      description: 'Freshly pressed watermelon with a hint of mint and lime.',
      category: 'Beverages',
      price: 130,
      isVeg: true,
      isAvailable: true,
    },

    // Bombay Burger Co. (pending approval)
    {
      restaurant: restaurants[3]._id,
      name: 'Classic Smash Burger',
      description: 'Double seared patty with cheddar, caramelized onions, and house sauce.',
      category: 'Main Course',
      price: 260,
      isVeg: false,
      isAvailable: true,
    },
    {
      restaurant: restaurants[3]._id,
      name: 'Loaded Cheese Fries',
      description: 'Crispy salted fries drizzled with warm jalapeno cheese sauce.',
      category: 'Starters',
      price: 150,
      isVeg: true,
      isAvailable: true,
    },
  ]);

  console.log('Creating sample delivered orders and reviews...');
  const defaultAddress = {
    label: customer.addresses[0].label,
    street: customer.addresses[0].street,
    city: customer.addresses[0].city,
    pincode: customer.addresses[0].pincode,
    location: {
      type: 'Point',
      coordinates: [...customer.addresses[0].location.coordinates],
    },
  };

  const spiceOrderItems = [
    {
      menuItem: menuItems[0]._id,
      name: menuItems[0].name,
      price: menuItems[0].price,
      quantity: 1,
    },
    {
      menuItem: menuItems[1]._id,
      name: menuItems[1].name,
      price: menuItems[1].price,
      quantity: 1,
    },
  ];

  const napoliOrderItems = [
    {
      menuItem: menuItems[5]._id,
      name: menuItems[5].name,
      price: menuItems[5].price,
      quantity: 1,
    },
    {
      menuItem: menuItems[7]._id,
      name: menuItems[7].name,
      price: menuItems[7].price,
      quantity: 1,
    },
  ];

  const greenBowlOrderItems = [
    {
      menuItem: menuItems[8]._id,
      name: menuItems[8].name,
      price: menuItems[8].price,
      quantity: 1,
    },
    {
      menuItem: menuItems[10]._id,
      name: menuItems[10].name,
      price: menuItems[10].price,
      quantity: 1,
    },
  ];

  const orders = await Order.create([
    {
      customer: customer._id,
      restaurant: restaurants[0]._id,
      driver: driver._id,
      items: spiceOrderItems,
      deliveryAddress: defaultAddress,
      ...calculateOrderTotals(spiceOrderItems),
      paymentMethod: 'UPI_QR',
      paymentStatus: 'PAID',
      paymentRef: 'FSYSEED0001',
      upiTransactionRef: '412345678901',
      status: 'DELIVERED',
    },
    {
      customer: customer._id,
      restaurant: restaurants[1]._id,
      driver: driver._id,
      items: napoliOrderItems,
      deliveryAddress: defaultAddress,
      ...calculateOrderTotals(napoliOrderItems),
      paymentMethod: 'COD',
      paymentStatus: 'PAID',
      status: 'DELIVERED',
    },
    {
      customer: customer._id,
      restaurant: restaurants[2]._id,
      driver: driver._id,
      items: greenBowlOrderItems,
      deliveryAddress: defaultAddress,
      ...calculateOrderTotals(greenBowlOrderItems),
      paymentMethod: 'UPI_QR',
      paymentStatus: 'PAID',
      paymentRef: 'FSYSEED0003',
      upiTransactionRef: '412345678902',
      status: 'DELIVERED',
    },
  ]);

  const reviews = await Review.create([
    {
      order: orders[0]._id,
      customer: customer._id,
      restaurant: restaurants[0]._id,
      rating: 5,
      comment: 'Rich Butter Chicken and super fresh Paneer Tikka!',
    },
    {
      order: orders[1]._id,
      customer: customer._id,
      restaurant: restaurants[1]._id,
      rating: 4,
      comment: 'Crispy sourdough Margherita pizza, delivered hot.',
    },
  ]);

  await Promise.all([
    recalculateRestaurantRating(restaurants[0]._id),
    recalculateRestaurantRating(restaurants[1]._id),
  ]);

  console.log(
    `Seeded ${users.length} users, ${restaurants.length} restaurants (1 pending approval), ${menuItems.length} menu items, ${orders.length} delivered orders, and ${reviews.length} reviews.`
  );
  console.log('Demo logins (password: password123):');
  console.log('  CUSTOMER:   customer@foodsy.dev');
  console.log('  RESTAURANT: restaurant1@foodsy.dev / restaurant2@foodsy.dev');
  console.log('  DRIVER:     driver@foodsy.dev');
  console.log('  ADMIN:      admin@foodsy.dev');

  await mongoose.connection.close();
  process.exit(0);
};

seedData().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
