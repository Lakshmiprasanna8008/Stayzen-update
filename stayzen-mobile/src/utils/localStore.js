export let localBookings = [
  {
    id: 'b1',
    propertyId: 'p1',
    propertyName: 'Bandra Luxury Apartment',
    city: 'Mumbai',
    rent: 28000,
    duration: '6 months',
    checkIn: '10 Jun 2026',
    status: 'pending',
  },
  {
    id: 'b2',
    propertyId: 'p2',
    propertyName: 'Jubilee Hills Villa',
    city: 'Hyderabad',
    rent: 45000,
    duration: '12 months',
    checkIn: '01 Jun 2026',
    status: 'confirmed',
  },
  {
    id: 'b3',
    propertyId: 'p3',
    propertyName: 'Indiranagar Coliving',
    city: 'Bangalore',
    rent: 18000,
    duration: '3 months',
    checkIn: '15 May 2026',
    status: 'active',
  },
  {
    id: 'b4',
    propertyId: 'p4',
    propertyName: 'Cyber City PG',
    city: 'Hyderabad',
    rent: 12000,
    duration: '1 month',
    checkIn: '01 Apr 2026',
    status: 'cancelled',
  }
];

export const addLocalBooking = (booking) => {
  localBookings = [booking, ...localBookings];
};

export const updateLocalBookingStatus = (id, status) => {
  localBookings = localBookings.map(b => b.id === id ? { ...b, status } : b);
};

export let localChats = [
  {
    id: 'c1',
    ownerName: 'Ramesh Kumar',
    lastMessage: 'Hi, yes the flat is available. When would you like to visit?',
    time: '10:30 AM',
    unread: 2,
  },
  {
    id: 'c2',
    ownerName: 'Suresh Raina',
    lastMessage: 'Sure, I will send the rental agreement by tonight.',
    time: 'Yesterday',
    unread: 0,
  }
];

export let localMessages = {
  'c1': [
    { id: 'm1', sender: 'owner', text: 'Hello! Thanks for your interest in Bandra Luxury Apartment.', time: '10:15 AM' },
    { id: 'm2', sender: 'user', text: 'Hi Ramesh, is the apartment still available for rent?', time: '10:20 AM' },
    { id: 'm3', sender: 'owner', text: 'Hi, yes the flat is available. When would you like to visit?', time: '10:30 AM' },
  ],
  'c2': [
    { id: 'm4', sender: 'user', text: 'Hi Suresh, can we negotiate the deposit amount?', time: '4:15 PM' },
    { id: 'm5', sender: 'owner', text: 'Sure, I will send the rental agreement by tonight.', time: '4:30 PM' },
  ]
};

export const addLocalMessage = (chatId, text) => {
  const newMsg = {
    id: 'm_' + Date.now(),
    sender: 'user',
    text,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  
  if (!localMessages[chatId]) {
    localMessages[chatId] = [];
  }
  localMessages[chatId].push(newMsg);
  
  const chatIndex = localChats.findIndex(c => c.id === chatId);
  if (chatIndex !== -1) {
    localChats[chatIndex].lastMessage = text;
    localChats[chatIndex].time = newMsg.time;
  }
};
