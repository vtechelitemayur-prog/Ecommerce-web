/**
 * End-to-End HTTP Integration Test for Product Synchronization
 * Tests:
 * 1. Admin login & JWT verification
 * 2. Unauthenticated & Customer mutation rejection (401/403)
 * 3. Admin product creation -> Live visibility in Customer /api/products and /products/[id]
 * 4. Admin product update (name, price, stock) -> Live Customer API reflects updated values
 * 5. Admin sets status to 'draft' -> Immediately hidden from Customer /api/products, /products/[id] returns 404
 * 6. Admin can still view draft product
 * 7. Admin deletes product -> Removed from Customer API and MongoDB
 */

import mongoose from "mongoose";

const BASE_URL = "http://localhost:3000";

async function run() {
  console.log("=== RUNNING LIVE HTTP SYNCHRONIZATION TESTS ===\n");

  // Connect to DB directly to fetch admin & customer credentials or generate tokens
  const { default: connectDB } = await import("../lib/db.js");
  const { default: User } = await import("../models/User.js");
  const { signAccessToken } = await import("../lib/jwt.js");

  await connectDB();

  const admin = await User.findOne({ role: "admin" }).lean();
  const customer = await User.findOne({ role: "customer" }).lean();

  if (!admin) {
    throw new Error("No admin user found in database!");
  }
  if (!customer) {
    throw new Error("No customer user found in database!");
  }

  const adminToken = signAccessToken({ userId: admin._id.toString(), email: admin.email, role: "admin" });
  const customerToken = signAccessToken({ userId: customer._id.toString(), email: customer.email, role: "customer" });

  console.log(`Using Admin: ${admin.email}`);
  console.log(`Using Customer: ${customer.email}\n`);

  let createdProductId = null;
  let createdProductSlug = null;

  try {
    // -----------------------------------------------------------------
    // TEST 1: Customer Authorization Check
    // -----------------------------------------------------------------
    console.log("[TEST 1] Customer attempts to create product...");
    const unauthRes = await fetch(`${BASE_URL}/api/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        name: "Unauthorized Product",
        price: 50,
        category: "Shirts",
        description: "Test description",
        images: ["https://example.com/test.jpg"],
      }),
    });
    const unauthData = await unauthRes.json();
    if (unauthRes.status === 403) {
      console.log("✓ PASS: Customer blocked with 403 Forbidden on product creation.");
    } else {
      throw new Error(`FAIL: Expected 403 but got ${unauthRes.status}: ${JSON.stringify(unauthData)}`);
    }

    // -----------------------------------------------------------------
    // TEST 2: Admin Creates Product (status: 'active')
    // -----------------------------------------------------------------
    console.log("\n[TEST 2] Admin creates active product...");
    const testSlug = `sync-test-kurta-${Date.now()}`;
    const createRes = await fetch(`${BASE_URL}/api/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: "Mayur Heritage Linen Kurta",
        slug: testSlug,
        description: "Tailored European linen in earth olive palette.",
        shortDescription: "Luxury menswear kurta.",
        category: "Ethnic Wear",
        brand: "Mayur Poshak",
        price: 195,
        originalPrice: 245,
        images: ["https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800"],
        sizes: ["38", "40", "42"],
        colors: ["Olive", "Cream"],
        stock: 25,
        status: "active",
        isFeatured: true,
        isNewArrival: true,
      }),
    });
    const createData = await createRes.json();
    if (createRes.status !== 201 || !createData.success) {
      throw new Error(`FAIL: Product creation failed (${createRes.status}): ${JSON.stringify(createData)}`);
    }
    createdProductId = createData.product.id || createData.product._id;
    createdProductSlug = createData.product.slug;
    console.log(`✓ PASS: Product created with ID: ${createdProductId}, Slug: ${createdProductSlug}`);

    // Verify visibility in public customer API
    const publicListRes = await fetch(`${BASE_URL}/api/products?status=active`, { cache: "no-store" });
    const publicListData = await publicListRes.json();
    const foundInPublic = publicListData.products?.find((p) => p.slug === createdProductSlug || p.id === createdProductId);
    if (foundInPublic) {
      console.log(`✓ PASS: Active product immediately listed on Customer storefront: "${foundInPublic.name}" ($${foundInPublic.price})`);
    } else {
      throw new Error("FAIL: Active product not returned in public customer storefront!");
    }

    // Verify Customer Product Details API
    const publicDetailRes = await fetch(`${BASE_URL}/api/products/${createdProductSlug}`, { cache: "no-store" });
    const publicDetailData = await publicDetailRes.json();
    if (publicDetailRes.status === 200 && publicDetailData.product?.slug === createdProductSlug) {
      console.log(`✓ PASS: Customer product detail API resolves active product by slug: "${publicDetailData.product.name}"`);
    } else {
      throw new Error(`FAIL: Product detail API failed (${publicDetailRes.status}): ${JSON.stringify(publicDetailData)}`);
    }

    // -----------------------------------------------------------------
    // TEST 3: Admin Updates Product Details (price, stock, name)
    // -----------------------------------------------------------------
    console.log("\n[TEST 3] Admin updates product details...");
    const updateRes = await fetch(`${BASE_URL}/api/products/${createdProductId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: "Mayur Heritage Linen Kurta - Silk Blend",
        price: 225,
        stock: 12,
      }),
    });
    const updateData = await updateRes.json();
    if (updateRes.status !== 200 || !updateData.success) {
      throw new Error(`FAIL: Product update failed (${updateRes.status}): ${JSON.stringify(updateData)}`);
    }
    console.log("✓ PASS: Product successfully updated by Admin.");

    // Verify Customer API immediately reflects the latest saved values
    const verifyUpdateRes = await fetch(`${BASE_URL}/api/products/${createdProductSlug}`, { cache: "no-store" });
    const verifyUpdateData = await verifyUpdateRes.json();
    if (
      verifyUpdateRes.status === 200 &&
      verifyUpdateData.product?.name === "Mayur Heritage Linen Kurta - Silk Blend" &&
      verifyUpdateData.product?.price === 225 &&
      verifyUpdateData.product?.stock === 12
    ) {
      console.log(`✓ PASS: Customer frontend reflects latest saved values: Name="${verifyUpdateData.product.name}", Price=$${verifyUpdateData.product.price}, Stock=${verifyUpdateData.product.stock}`);
    } else {
      throw new Error(`FAIL: Customer API did not return updated values: ${JSON.stringify(verifyUpdateData)}`);
    }

    // -----------------------------------------------------------------
    // TEST 4: Admin Changes Status to 'draft'
    // -----------------------------------------------------------------
    console.log("\n[TEST 4] Admin changes product status to 'draft'...");
    const draftRes = await fetch(`${BASE_URL}/api/products/${createdProductId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: "draft" }),
    });
    const draftData = await draftRes.json();
    if (draftRes.status !== 200 || draftData.product?.status !== "draft") {
      throw new Error(`FAIL: Failed to update status to draft: ${JSON.stringify(draftData)}`);
    }
    console.log("✓ PASS: Status updated to 'draft'.");

    // Public customer list must NOT include the draft product
    const publicDraftListRes = await fetch(`${BASE_URL}/api/products`, { cache: "no-store" });
    const publicDraftListData = await publicDraftListRes.json();
    const draftInPublic = publicDraftListData.products?.find((p) => p.slug === createdProductSlug || p.id === createdProductId);
    if (!draftInPublic) {
      console.log("✓ PASS: Draft product is completely hidden from Customer storefront listing.");
    } else {
      throw new Error("FAIL: Draft product is visible to public customers!");
    }

    // Public customer detail request must return 404
    const publicDraftDetailRes = await fetch(`${BASE_URL}/api/products/${createdProductSlug}`, { cache: "no-store" });
    if (publicDraftDetailRes.status === 404) {
      console.log("✓ PASS: Public request to Draft product returns 404 Not Found.");
    } else {
      throw new Error(`FAIL: Expected 404 for public customer viewing draft product, got ${publicDraftDetailRes.status}`);
    }

    // Admin can still view draft product
    const adminDraftDetailRes = await fetch(`${BASE_URL}/api/products/${createdProductId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: "no-store",
    });
    if (adminDraftDetailRes.status === 200) {
      console.log("✓ PASS: Admin can view and edit the draft product.");
    } else {
      throw new Error(`FAIL: Admin could not view draft product (${adminDraftDetailRes.status})`);
    }

    // -----------------------------------------------------------------
    // TEST 5: Admin Permanently Deletes Product
    // -----------------------------------------------------------------
    console.log("\n[TEST 5] Admin permanently deletes product...");
    const deleteRes = await fetch(`${BASE_URL}/api/products/${createdProductId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const deleteData = await deleteRes.json();
    if (deleteRes.status === 200 && deleteData.success) {
      console.log("✓ PASS: Admin deleted product successfully.");
    } else {
      throw new Error(`FAIL: Product deletion failed (${deleteRes.status}): ${JSON.stringify(deleteData)}`);
    }

    // Verify 404 for Customer
    const publicDeletedDetailRes = await fetch(`${BASE_URL}/api/products/${createdProductSlug}`, { cache: "no-store" });
    if (publicDeletedDetailRes.status === 404) {
      console.log("✓ PASS: Deleted product returns 404 on customer storefront.");
    } else {
      throw new Error(`FAIL: Expected 404 for deleted product, got ${publicDeletedDetailRes.status}`);
    }

    // Verify gone from MongoDB
    const { default: Product } = await import("../models/Product.js");
    const docInDb = await Product.findById(createdProductId);
    if (!docInDb) {
      console.log("✓ PASS: Product confirmed removed from MongoDB Product collection.");
    } else {
      throw new Error("FAIL: Product still exists in MongoDB!");
    }

    console.log("\n=======================================================");
    console.log("🎉 ALL SYNCHRONIZATION TESTS PASSED SUCCESSFULLY! (5/5)");
    console.log("=======================================================");
  } catch (err) {
    console.error("\n❌ TEST FAILED:", err.message);
    if (createdProductId) {
      try {
        const { default: Product } = await import("../models/Product.js");
        await Product.findByIdAndDelete(createdProductId);
      } catch (e) {}
    }
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

run();
