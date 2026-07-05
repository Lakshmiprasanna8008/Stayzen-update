import { initializeApp } from "firebase/app";
import { getFirestore, collection, addDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyA2-Pnc7p8NvjEhIB0ZVh64DifRDeS0FSE",
  authDomain: "stayzen-dcc00.firebaseapp.com",
  projectId: "stayzen-dcc00",
  storageBucket: "stayzen-dcc00.firebasestorage.app",
  messagingSenderId: "538053550578",
  appId: "1:538053550578:web:b093963a84778e46804b6b"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const dummyBlog = {
  title: "Modern Living: The Ultimate Guide to Choosing Your Perfect PG in 2026",
  slug: "choosing-perfect-pg-2026",
  imageUrl: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1200&q=80",
  createdAt: new Date().toISOString(),
  sections: [
    {
      subHeading: "1. Location is Everything: Proximity to Work & Transport",
      passage: "The most critical factor in your PG search should always be location. A room that saves you 45 minutes of commute time every day is worth more than a slightly larger balcony. Look for properties within a 2km radius of your workplace or major transit hubs like Metro stations.\n\nAt StayZen, we provide integrated maps to help you visualize the commute before you even book a visit.",
      sideImageUrl: "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?auto=format&fit=crop&w=600&q=80"
    },
    {
      subHeading: "2. Amenity Check: What’s 'Must-Have' vs. 'Nice-to-Have'",
      passage: "Don't get distracted by gym memberships or gaming rooms if the basic amenities are missing. High-speed Wi-Fi, 24/7 power backup, and regular housekeeping are the three pillars of a comfortable PG life.\n\nAlways ask about the 'hidden' amenities like washing machine availability, refrigerator access, and personal cupboard locks.",
      sideImageUrl: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=600&q=80"
    },
    {
      subHeading: "3. Roommate Chemistry: Finding Your Tribe",
      passage: "Who you live with is just as important as where you live. A mismatched roommate can lead to stressful evenings and awkward silences. This is why StayZen introduced our unique Roommate Matching algorithm.\n\nYou can match with residents based on dietary preferences, sleep schedules, and profession, ensuring a harmonious living environment from day one.",
      sideImageUrl: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=600&q=80"
    },
    {
      subHeading: "4. Budgeting Smartly: Beyond the Monthly Rent",
      passage: "The listed rent is rarely the total cost. When comparing PGs, calculate the 'effective rent' by adding electricity bills, maintenance charges, and food costs. Some PGs include all-inclusive packages while others bill every utility separately.\n\nKeep an eye on the security deposit too - modern PGs usually ask for 1-2 months, while traditional setups might demand more.",
      sideImageUrl: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=600&q=80"
    },
    {
      subHeading: "5. Safety First: Verifying Property Security",
      passage: "Your peace of mind is priceless. Ensure the property has functional CCTV in common areas, secure entry points (Biometric or Card access), and a verified staff directory. \n\nBefore moving in, always check the locks on your personal storage and bedroom doors. At StayZen, we only list properties that meet our rigorous 20-point safety checklist.",
      sideImageUrl: "https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=600&q=80"
    }
  ]
};

async function seed() {
  try {
    const docRef = await addDoc(collection(db, "blogs"), dummyBlog);
    console.log("Blog seeded with ID: ", docRef.id);
  } catch (e) {
    console.error("Error seeding: ", e);
  }
}

seed();
