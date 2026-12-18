require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Restaurant = require('./models/Restaurant');
const MenuItem = require('./models/MenuItem');
const Order = require('./models/Order');
const Review = require('./models/Review');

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
        },
        {
          label: 'Office',
          street: '18 Outer Ring Road, Bellandur',
          city: 'Bengaluru',
          pincode: '560103',
          isDefault: false,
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
      name: 'Admin User',
      email: 'admin@foodsy.dev',
      phone: '9876543214',
      password: 'password123',
      role: 'ADMIN',
    },
  ]);

  const owner1 = users[1];
  const owner2 = users[2];

  console.log('Creating sample restaurants...');
  const restaurants = await Restaurant.create([
    {
      owner: owner1._id,
      name: 'Spice Route Kitchen',
      description: 'Authentic North Indian curries, tandoor specials, and biryanis.',
      cuisines: ['North Indian', 'Biryani', 'Mughlai'],
      address: '12th Main, Indiranagar, Bengaluru',
      image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800',
      prepTimeMins: 30,
      isOpen: true,
      isApproved: true,
      avgRating: 4.5,
      totalReviews: 12,
    },
    {
      owner: owner2._id,
      name: 'Napoli Woodfire Pizza',
      description: 'Hand-stretched sourdough pizzas, pastas, and Italian desserts.',
      cuisines: ['Italian', 'Pizza', 'Fast Food'],
      address: '80 Feet Road, Koramangala, Bengaluru',
      image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800',
      prepTimeMins: 25,
      isOpen: true,
      isApproved: true,
      avgRating: 4.3,
      totalReviews: 8,
    },
    {
      owner: owner1._id,
      name: 'Green Bowl Express',
      description: 'Fresh wholesome bowls, salads, and cold-pressed juices.',
      cuisines: ['Healthy', 'Salads', 'Beverages'],
      address: 'Church Street, Bengaluru',
      image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800',
      prepTimeMins: 20,
      isOpen: true,
      isApproved: true,
      avgRating: 4.7,
      totalReviews: 5,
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
  ]);

  console.log(
    `Seeded ${users.length} users, ${restaurants.length} restaurants, and ${menuItems.length} menu items.`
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
