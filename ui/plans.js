/* Hand-made floor plans for "What he can do" (app3). One plan per system the app knows by its abilities: a plan
   applies when it places at least 80% of a system's endpoint keys. Any other system is laid out automatically, one room
   per area (app.js, floorPlan). Nothing here is required: without this file every system gets the automatic plan.

   The shop's plan is a port of the film's building (video/v2/look/worlds/data/building.js, with the canon of
   worlds2/data/canon.js): the same six rooms in the same places, front door on the left (Market Place), the back door
   on the right (the lane, where deliveries come in), and each of the 24 abilities in the room where it happens. It is
   redrawn for a 360-unit-wide panel, not to scale, so that every room name fits at 15px; the Workload room is the
   space the film keeps for the piece Barnaby builds.

   Units: the drawing is W x H; rooms are rects [x, y, w, h]. A door is [x1, y1, x2, y2] on a wall; `door` names the one
   a given key hangs on, and `into` (+1 or -1) says which side of that wall the room is on. `hub` is where a shortcut's
   passage meets the room. `about` is what the room holds, in the household's words (the list's subheading).
   Each room's name and count sit at its top left and his mark (the rooms he just went into) at its bottom right, so
   the doors with keys and the passage are placed clear of both: `keyAt` hangs a key at a point of its own (the
   Workshop's, at the top of its doorway), and the shortcut runs from the Counter through that doorway onto the
   workshop floor, as it does in the film. */
(function () {
  const shop = {
    id: 'spokes-and-sprockets',
    W: 360, H: 190,
    rooms: [
      { id: 'counter', name: 'Counter', about: 'Customers, texts and the till', rect: [0, 0, 92, 190], door: 'front', into: 1, hub: [34, 158] },
      { id: 'workshop', name: 'Workshop', about: 'Repair jobs and the mechanics', rect: [92, 80, 170, 110], door: 'arch', keyAt: [99, 141], hub: [205, 158] },
      { id: 'stockroom', name: 'Stockroom', about: 'Parts on the shelves', rect: [262, 0, 98, 104], door: 'stock', into: 1, hub: [300, 66] },
      { id: 'backdoor', name: 'Back door', about: 'Supplier orders and deliveries', rect: [262, 104, 98, 86], door: 'back', into: -1, hub: [300, 172] },
      { id: 'office', name: 'Office', about: 'The day at a glance', rect: [92, 0, 76, 80], door: 'office', into: 1, hub: [120, 58] },
      /* the space kept for a new piece: empty until Barnaby builds one; any ability this plan doesn't place lands here */
      { id: 'workload', name: 'Workload', about: 'Each mechanic’s hours', rect: [168, 0, 94, 80], door: 'spare', into: 1, hub: [200, 58],
        spare: true, otherName: 'New pieces', otherAbout: 'What Barnaby added' },
    ],
    doors: {
      front: [0, 140, 0, 164],          // the shop door, onto Market Place
      office: [92, 50, 92, 68],         // behind the counter
      arch: [92, 126, 92, 168],         // the doorway from the shop floor (the bell sits here); the shortcut runs through it
      spare: [168, 50, 168, 66],
      stock: [262, 84, 262, 100],
      lobby: [262, 150, 262, 168],      // the workshop to the back door
      stocklobby: [296, 104, 316, 104], // the stockroom to the back door
      back: [360, 124, 360, 164],       // the double back door, where deliveries come in
    },
    /* every ability, by its endpoint key, in the room where it happens (building.js groups: counter and till -> Counter) */
    places: {
      'GET /api/customers/search/{name}': 'counter',
      'GET /api/customers/{customer_id}': 'counter',
      'POST /api/customers': 'counter',
      'POST /api/jobs': 'counter',
      'POST /api/customers/{customer_id}/notify': 'counter',
      'GET /api/notifications/recent': 'counter',
      'GET /api/invoices/unpaid': 'counter',
      'POST /api/invoices': 'counter',
      'GET /api/reports/takings/{day}': 'counter',
      'GET /api/jobs/open': 'workshop',
      'GET /api/jobs/due/{day}': 'workshop',
      'GET /api/jobs/{job_id}': 'workshop',
      'POST /api/jobs/{job_id}/status': 'workshop',
      'POST /api/jobs/{job_id}/assign': 'workshop',
      'GET /api/mechanics': 'workshop',
      'DELETE /api/jobs/{job_id}': 'workshop',
      'GET /api/parts/low': 'stockroom',
      'GET /api/parts': 'stockroom',
      'POST /api/parts/{part_id}/adjust': 'stockroom',
      'POST /api/purchase-orders': 'backdoor',
      'GET /api/purchase-orders': 'backdoor',
      'POST /api/purchase-orders/{po_id}/receive': 'backdoor',
      'GET /api/reports/today': 'office',
      'GET /api/reports/workload/{day}': 'workload',
    },
    /* the room every unplaced ability goes to (a piece built live that isn't the workload report) */
    elsewhere: 'workload',
    /* only the workload report keeps the room's own name; anything else built there is "New pieces" */
    named: { workload: ['GET /api/reports/workload/{day}'] },
  };
  window.BarnabyPlans = (window.BarnabyPlans || []).concat([shop]);
})();
