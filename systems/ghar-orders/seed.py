# seed.py - put the orders database back to a known state.  python seed.py
# Dates are relative to "today" (db.today(), which GHAR_TODAY can override), so the data never goes stale:
# this month's shipments sit in the 7 days up to today (use a today on or after the 8th of the month), and last
# month's are laid out from the 1st of the previous month.
import os
from datetime import date, timedelta

import db

CARRIERS = [  # name, support phone, support email
    ("Delhivery", "+91 124 671 9500", "support@delhivery.example.com"),
    ("Blue Dart", "+91 22 6896 5000", "care@bluedart.example.com"),
    ("Ekart", "+91 80 6727 4000", "support@ekart.example.com"),
    ("DTDC", "+91 80 2536 5032", "customersupport@dtdc.example.com"),
    ("Shadowfax", "+91 80 4719 2000", "support@shadowfax.example.com"),
]

PRODUCTS = [  # sku, name, category, price (rupees)
    ("GC-BED-Q01", "Handloom cotton bedsheet set (queen)", "Bed and bath", 1899),
    ("GC-BED-K02", "Block-print bedsheet set (king)", "Bed and bath", 2299),
    ("GC-TWL-04", "Cotton bath towels (set of 4)", "Bed and bath", 1199),
    ("GC-CSH-05", "Embroidered cushion covers (set of 5)", "Living", 999),
    ("GC-RUG-46", "Handwoven cotton dhurrie (4 x 6 ft)", "Living", 2499),
    ("GC-RUN-01", "Block-print table runner", "Dining", 649),
    ("GC-DIN-18", "Stoneware dinner set (18 pieces)", "Dining", 3499),
    ("GC-TRY-01", "Sheesham wood serving tray", "Dining", 1149),
    ("GC-BTL-01", "Copper water bottle (1 litre)", "Kitchen", 899),
    ("GC-TIF-03", "Steel tiffin (3 tier)", "Kitchen", 749),
    ("GC-PLT-03", "Terracotta planters (set of 3)", "Garden", 1249),
    ("GC-DIY-02", "Brass diyas (pair)", "Decor", 749),
    ("GC-CND-02", "Soy wax candles (pair)", "Decor", 599),
    ("GC-LMP-01", "Cane pendant lamp", "Lighting", 2199),
    ("GC-BSK-03", "Jute storage baskets (set of 3)", "Storage", 1099),
]

CUSTOMERS = [  # name, phone, city, state, pincode, joined   (email: first.last@example.com)
    ("Ananya Krishnan", "98450 31207", "Bengaluru", "Karnataka", "560038", "2024-02-11"),
    ("Rahul Menon", "99001 47852", "Bengaluru", "Karnataka", "560066", "2025-06-03"),
    ("Divya Hegde", "98860 22914", "Bengaluru", "Karnataka", "560041", "2023-10-19"),
    ("Priya Deshmukh", "98220 51438", "Pune", "Maharashtra", "411045", "2023-04-27"),
    ("Arjun Mehta", "98200 73561", "Mumbai", "Maharashtra", "400050", "2024-08-15"),
    ("Sneha Kulkarni", "97640 18823", "Pune", "Maharashtra", "411057", "2025-01-09"),
    ("Vikram Reddy", "98490 66012", "Hyderabad", "Telangana", "500081", "2024-11-30"),
    ("Lakshmi Narayanan", "94440 37295", "Chennai", "Tamil Nadu", "600020", "2023-07-14"),
    ("Sourav Banerjee", "98310 42876", "Kolkata", "West Bengal", "700019", "2025-03-22"),
    ("Neha Srivastava", "94150 28734", "Lucknow", "Uttar Pradesh", "226010", "2024-10-05"),
    ("Rohit Kapoor", "98110 95347", "New Delhi", "Delhi", "110024", "2023-12-18"),
    ("Kavya Iyer", "98990 14562", "Gurugram", "Haryana", "122002", "2025-05-26"),
    ("Harsh Patel", "98250 63419", "Ahmedabad", "Gujarat", "380015", "2024-01-08"),
    ("Meghna Shah", "98670 20981", "Mumbai", "Maharashtra", "400076", "2025-08-19"),
    ("Aditi Sharma", "94140 77320", "Jaipur", "Rajasthan", "302017", "2024-06-02"),
    ("Nikhil Jain", "98260 31784", "Indore", "Madhya Pradesh", "452010", "2025-09-11"),
    ("Anjali Nair", "94470 58216", "Kochi", "Kerala", "682020", "2024-04-23"),
    ("Siddharth Verma", "98710 46093", "Noida", "Uttar Pradesh", "201301", "2025-11-02"),
    ("Gurpreet Kaur", "98140 72658", "Chandigarh", "Chandigarh", "160022", "2024-09-17"),
    ("Aniket Joshi", "98230 19475", "Nagpur", "Maharashtra", "440010", "2025-02-14"),
    ("Pooja Trivedi", "98790 60347", "Vadodara", "Gujarat", "390007", "2023-11-29"),
    ("Tanvi Gokhale", "98192 84730", "Thane", "Maharashtra", "400601", "2024-12-12"),
    ("Omkar Pawar", "98500 27164", "Nashik", "Maharashtra", "422005", "2025-07-07"),
    ("Ishaan Malhotra", "99860 35418", "Bengaluru", "Karnataka", "560034", "2024-03-30"),
    ("Farhan Qureshi", "98480 91267", "Hyderabad", "Telangana", "500034", "2025-04-16"),
    ("Shreya Ghosh", "98300 56782", "Kolkata", "West Bengal", "700091", "2024-07-21"),
    ("Karan Singh", "98100 43915", "New Delhi", "Delhi", "110017", "2023-09-03"),
    ("Zoya Khan", "98330 70248", "Mumbai", "Maharashtra", "400050", "2025-10-28"),
    ("Nandini Gowda", "99010 62853", "Bengaluru", "Karnataka", "560011", "2024-05-06"),
]

# This month: shipment id, carrier, AWB, destination, dispatched, promised, delivered (days from today; None: not
# yet), status. Late this month: Delhivery 5 (7301, 7302, 7303, 7307, 7311), Ekart 2 (7305, 7312), Blue Dart 1
# (7308), DTDC 1 (7310), Shadowfax 0. Still on the way past their promised date: 7301 (3 days) and 7310 (2 days).
SHIPMENTS_THIS_MONTH = [
    (7301, "Delhivery", "1490811230417", "Bengaluru", -7, -3, None, "in transit"),
    (7302, "Delhivery", "1490811230428", "Hyderabad", -7, -5, -3, "delivered"),
    (7303, "Delhivery", "1490811230436", "Kolkata", -7, -3, -1, "delivered"),
    (7304, "Blue Dart", "77012345310", "New Delhi", -7, -5, -5, "delivered"),
    (7305, "Ekart", "FMPC2216034871", "Jaipur", -7, -4, -2, "delivered"),
    (7306, "DTDC", "D71204588", "Nagpur", -7, -4, -4, "delivered"),
    (7307, "Delhivery", "1490811230513", "Chennai", -6, -4, -2, "delivered"),
    (7308, "Blue Dart", "77012345402", "Gurugram", -6, -4, -3, "delivered"),
    (7309, "Ekart", "FMPC2216035126", "Indore", -6, -3, -3, "delivered"),
    (7310, "DTDC", "D71204631", "Chandigarh", -6, -2, None, "in transit"),
    (7311, "Delhivery", "1490811230655", "Lucknow", -5, -2, 0, "delivered"),
    (7312, "Ekart", "FMPC2216035480", "Kochi", -5, -1, 0, "delivered"),
    (7313, "Delhivery", "1490811230702", "Pune", -4, -3, -3, "delivered"),
    (7314, "Shadowfax", "SF4419027635", "Mumbai", -4, -3, -3, "delivered"),
    (7315, "Blue Dart", "77012345587", "Ahmedabad", -3, -1, -1, "delivered"),
    (7316, "DTDC", "D71204702", "Vadodara", -3, 0, -1, "delivered"),
    (7317, "Delhivery", "1490811230841", "Thane", -2, 0, None, "out for delivery"),
    (7318, "Shadowfax", "SF4419028110", "Pune", -2, -1, -1, "delivered"),
    (7319, "Ekart", "FMPC2216036012", "Noida", -2, 2, None, "in transit"),
    (7320, "Blue Dart", "77012345719", "Mumbai", -1, 1, None, "in transit"),
    (7321, "Shadowfax", "SF4419028574", "Nashik", -1, 1, None, "in transit"),
]

# Last month: as above, but days from the 1st of the previous month. All delivered.
# Late last month: Ekart 3 (7201, 7204, 7208), DTDC 2 (7205, 7210), Delhivery 1 (7207), Blue Dart 1 (7209).
SHIPMENTS_LAST_MONTH = [
    (7201, "Ekart", "FMPC2215870342", "Jaipur", 2, 5, 7),
    (7202, "Delhivery", "1490810984127", "Bengaluru", 3, 6, 6),
    (7203, "Blue Dart", "77012339044", "Mumbai", 4, 6, 6),
    (7204, "Ekart", "FMPC2215871893", "Hyderabad", 6, 9, 11),
    (7205, "DTDC", "D71196520", "Pune", 8, 10, 12),
    (7206, "Shadowfax", "SF4418731206", "Thane", 9, 10, 10),
    (7207, "Delhivery", "1490810985566", "Chennai", 11, 14, 15),
    (7208, "Ekart", "FMPC2215873310", "Kolkata", 13, 17, 19),
    (7209, "Blue Dart", "77012340128", "Gurugram", 15, 17, 18),
    (7210, "DTDC", "D71197304", "Ahmedabad", 18, 21, 23),
    (7211, "Delhivery", "1490810987012", "Lucknow", 20, 24, 24),
    (7212, "Shadowfax", "SF4418733985", "Pune", 22, 23, 23),
    (7213, "Blue Dart", "77012341260", "Bengaluru", 24, 26, 26),
]

# order id, customer, placed (days from today), [(sku, qty)], shipping charge, payment, shipment (None: not yet)
ORDERS_THIS_MONTH = [
    (50401, "Vikram Reddy", -9, [("GC-TWL-04", 1)], 79, "UPI", 7302),
    (50402, "Ananya Krishnan", -9, [("GC-BED-Q01", 1)], 99, "UPI", 7301),
    (50403, "Sourav Banerjee", -9, [("GC-RUG-46", 1)], 99, "Card", 7303),
    (50404, "Rohit Kapoor", -8, [("GC-LMP-01", 1)], 99, "Card", 7304),
    (50405, "Rahul Menon", -8, [("GC-PLT-03", 1)], 99, "Card", 7301),
    (50406, "Aditi Sharma", -8, [("GC-DIN-18", 1)], 0, "UPI", 7305),
    (50407, "Aniket Joshi", -8, [("GC-TIF-03", 1)], 79, "Cash on delivery", 7306),
    (50408, "Divya Hegde", -8, [("GC-DIY-02", 1)], 79, "UPI", 7301),
    (50409, "Lakshmi Narayanan", -7, [("GC-CSH-05", 1), ("GC-RUN-01", 1)], 99, "UPI", 7307),
    (50410, "Kavya Iyer", -7, [("GC-RUN-01", 1)], 79, "Card", 7308),
    (50411, "Nikhil Jain", -7, [("GC-BTL-01", 1)], 79, "UPI", 7309),
    (50412, "Gurpreet Kaur", -7, [("GC-BED-K02", 1)], 99, "UPI", 7310),
    (50413, "Neha Srivastava", -6, [("GC-CND-02", 1), ("GC-DIY-02", 1)], 79, "UPI", 7311),
    (50414, "Anjali Nair", -6, [("GC-BSK-03", 1)], 79, "Card", 7312),
    (50415, "Priya Deshmukh", -5, [("GC-CSH-05", 1)], 79, "UPI", 7313),
    (50416, "Arjun Mehta", -5, [("GC-TRY-01", 1)], 79, "Card", 7314),
    (50417, "Meghna Shah", -5, [("GC-TWL-04", 1)], 79, "UPI", 7314),
    (50418, "Harsh Patel", -4, [("GC-BTL-01", 1), ("GC-TIF-03", 1)], 99, "Cash on delivery", 7315),
    (50419, "Pooja Trivedi", -4, [("GC-RUN-01", 1), ("GC-CND-02", 1)], 79, "UPI", 7316),
    (50420, "Tanvi Gokhale", -3, [("GC-LMP-01", 1)], 99, "Card", 7317),
    (50421, "Sneha Kulkarni", -3, [("GC-PLT-03", 1)], 99, "UPI", 7318),
    (50422, "Siddharth Verma", -3, [("GC-RUG-46", 1)], 99, "Card", 7319),
    (50423, "Zoya Khan", -2, [("GC-BED-K02", 1)], 99, "UPI", 7320),
    (50424, "Omkar Pawar", -2, [("GC-BSK-03", 1)], 79, "Cash on delivery", 7321),
    (50425, "Ishaan Malhotra", -1, [("GC-CSH-05", 1)], 79, "UPI", None),
    (50426, "Farhan Qureshi", 0, [("GC-DIN-18", 1)], 0, "Card", None),
    (50427, "Shreya Ghosh", 0, [("GC-CND-02", 2)], 79, "UPI", None),
]

# Last month's orders: days from the 1st of the previous month. 50314 was cancelled before dispatch.
ORDERS_LAST_MONTH = [
    (50301, "Aditi Sharma", 1, [("GC-CSH-05", 1)], 79, "UPI", 7201),
    (50302, "Ishaan Malhotra", 2, [("GC-LMP-01", 1)], 99, "Card", 7202),
    (50303, "Arjun Mehta", 3, [("GC-BTL-01", 1)], 79, "UPI", 7203),
    (50304, "Farhan Qureshi", 5, [("GC-TWL-04", 1)], 79, "UPI", 7204),
    (50305, "Sneha Kulkarni", 7, [("GC-DIY-02", 1), ("GC-CND-02", 1)], 79, "UPI", 7205),
    (50306, "Tanvi Gokhale", 8, [("GC-RUN-01", 1)], 79, "Card", 7206),
    (50307, "Lakshmi Narayanan", 10, [("GC-TRY-01", 1)], 79, "UPI", 7207),
    (50308, "Shreya Ghosh", 12, [("GC-BED-Q01", 1)], 99, "UPI", 7208),
    (50309, "Kavya Iyer", 14, [("GC-BSK-03", 1)], 79, "Card", 7209),
    (50310, "Harsh Patel", 17, [("GC-DIN-18", 1)], 0, "Cash on delivery", 7210),
    (50311, "Neha Srivastava", 19, [("GC-CSH-05", 1), ("GC-CND-02", 1)], 79, "UPI", 7211),
    (50312, "Priya Deshmukh", 21, [("GC-BED-K02", 1)], 99, "UPI", 7212),
    (50313, "Nandini Gowda", 23, [("GC-PLT-03", 1)], 99, "Card", 7213),
    (50314, "Karan Singh", 25, [("GC-RUG-46", 1)], 99, "Card", None),
]

REFUNDS = [  # order id, amount, reason, days from the 1st of the previous month, time
    (50307, 79, "Shipping charge refunded: delivered a day after the promised date", 16, "11:20:00"),
    (50308, 99, "Shipping charge refunded: delivered two days after the promised date", 20, "15:05:00"),
    (50314, 2598, "Order cancelled by the customer before dispatch", 25, "17:40:00"),
]


def email(name):
    return name.lower().replace(" ", ".") + "@example.com"


def seed():
    if os.path.exists(db.DB_PATH):
        os.remove(db.DB_PATH)
    db.init_db()
    t = date.fromisoformat(db.today())
    first = t.replace(day=1)
    last_month = (first - timedelta(days=1)).replace(day=1)
    d = lambda n: (t + timedelta(days=n)).isoformat()  # noqa: E731
    p = lambda n: (last_month + timedelta(days=n)).isoformat()  # noqa: E731
    con = db.connect()
    carriers = {name: con.execute("INSERT INTO carriers (name, support_phone, support_email) VALUES (?,?,?)",
                                  (name, phone, mail)).lastrowid for name, phone, mail in CARRIERS}
    products = {}
    for sku, name, category, price in PRODUCTS:
        products[sku] = (con.execute("INSERT INTO products (sku, name, category, price) VALUES (?,?,?,?)",
                                     (sku, name, category, price)).lastrowid, price)
    customers = {}
    for name, phone, city, state, pincode, joined in CUSTOMERS:
        customers[name] = con.execute(
            "INSERT INTO customers (name, email, phone, city, state, pincode, joined) VALUES (?,?,?,?,?,?,?)",
            (name, email(name), "+91 " + phone, city, state, pincode, joined)).lastrowid
    shipments = [(sid, carrier, awb, dest, d(a), d(b), d(c) if c is not None else None, status)
                 for sid, carrier, awb, dest, a, b, c, status in SHIPMENTS_THIS_MONTH]
    shipments += [(sid, carrier, awb, dest, p(a), p(b), p(c), "delivered")
                  for sid, carrier, awb, dest, a, b, c in SHIPMENTS_LAST_MONTH]
    status_of = {}
    for sid, carrier, awb, dest, dispatched, promised, delivered, status in shipments:
        con.execute("INSERT INTO shipments (id, carrier_id, awb, origin, destination, dispatched_on, promised_by,"
                    " delivered_on, status) VALUES (?,?,?,?,?,?,?,?,?)",
                    (sid, carriers[carrier], awb, "Bhiwandi", dest, dispatched, promised, delivered, status))
        status_of[sid] = status
    orders = [(oid, cust, d(n), items, ship, pay, sid) for oid, cust, n, items, ship, pay, sid in ORDERS_THIS_MONTH]
    orders += [(oid, cust, p(n), items, ship, pay, sid) for oid, cust, n, items, ship, pay, sid in ORDERS_LAST_MONTH]
    for oid, cust, placed, items, shipping, payment, sid in orders:
        if sid is None:
            status = "cancelled" if placed < first.isoformat() else "processing"
        else:
            status = "delivered" if status_of[sid] == "delivered" else "shipped"
        subtotal = sum(products[sku][1] * qty for sku, qty in items)
        con.execute("INSERT INTO orders (id, customer_id, placed_on, status, payment, subtotal, shipping_charge,"
                    " shipment_id) VALUES (?,?,?,?,?,?,?,?)",
                    (oid, customers[cust], placed, status, payment, subtotal, shipping, sid))
        for sku, qty in items:
            con.execute("INSERT INTO order_items (order_id, product_id, qty, unit_price) VALUES (?,?,?,?)",
                        (oid, products[sku][0], qty, products[sku][1]))
    for oid, amount, reason, n, at in REFUNDS:
        con.execute("INSERT INTO refunds (order_id, amount, reason, created_at) VALUES (?,?,?,?)",
                    (oid, amount, reason, f"{p(n)} {at}"))
    con.commit()
    con.close()
    return {"db": db.DB_PATH, "today": d(0), "customers": len(CUSTOMERS), "orders": len(orders),
            "shipments": len(shipments), "delayed": [7301, 7310]}


if __name__ == "__main__":
    print(seed())
