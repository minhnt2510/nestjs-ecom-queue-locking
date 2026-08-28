async function test() {
  try {
    const res = await fetch('http://localhost:3000/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'minh@test.com', password: '123456' })
    });
    const loginData = await res.json();
    const token = loginData.accessToken;
    
    // Now try to post an order
    const orderRes = await fetch('http://localhost:3000/buyer/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      },
      body: JSON.stringify({ cartItemIds: [1] })
    });
    console.log("Order Res Status:", orderRes.status);
    console.log("Order Res Data:", await orderRes.json());
  } catch(e) {
    console.log(e);
  }
}
test();
