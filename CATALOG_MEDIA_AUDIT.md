# ShantyMac Pleasures catalog media audit

Reviewed the live catalog through the production sitemap and a read-only query of the connected products table on December 14, 2026. Product prices, quantities, and descriptions were not changed.

## Summary

- 36 product records are public in the current catalog; the schema has no publication-status field.
- All 36 records had positive inventory when reviewed.
- All 36 had `featured = false` and `bestseller = false`.
- 6 records used the same Cloudinary logo image as their product image.
- 30 records used the same `placehold.co` “Product Image” placeholder. One exact matching local photo has since been associated with product 32; 29 still need original photography.
- Both external image URLs responded successfully (HTTP 200), but neither URL represented the products. The six logo records duplicated one another, as did the 30 placeholder records.
- Every product had non-empty alternative text. Most text repeated the product name; image 32 now has a descriptive alternative.

## Product records needing original photography

### Logo image currently shown

All six used the shared Cloudinary asset ending in `logo_h0gl7i.png`:

- ID 20 — ShantyMac Scarlet Lick & Thrill
- ID 21 — ShantyMac CupKiss Suction Licker
- ID 22 — ShantyMac MochaHeat Throbbing Dildo
- ID 23 — ShantyMac BlushForm Remote Dildo
- ID 24 — ShantyMac CocoaReal Classic Dildo
- ID 26 — ShantyMac ScarletSuction Tongue Teaser

### Placeholder image currently shown

All used the same 800 × 800 `placehold.co` product placeholder. Product 32 is now corrected; photography is still required for:

- ID 19 — ShantyMac PinkPulse Suction Vibrator
- ID 25 — ShantyMac CocoaSync Remote Lick Vibrator
- ID 27 — ShantyMac MidWave Rechargeable Wand
- ID 28 — ShantyMac DuoTone Rechargeable Fleshlight
- ID 29 — ShantyMac RoseDrop Suction Massager
- ID 30 — ShantyMac FingerTouch Rechargeable Vibrator
- ID 31 — ShantyMac SpectrumGlow Remote Butt Plug
- ID 33 — ShantyMac NoirDoor Support Swing
- ID 34 — ShantyMac PowerMotion Silicone Machine
- ID 35 — ShantyMac NaturalTouch 3-in-1 Silicone Form
- ID 36 — ShantyMac NaturalTouch Duo Silicone Form
- ID 37 — ShantyMac ProBloom Rose Suction Set
- ID 38 — ShantyMac CocoaLength 12-Inch Realistic Dildo
- ID 39 — ShantyMac NaturalLength 12-Inch Realistic Dildo
- ID 40 — ShantyMac OnyxLength 12-Inch Silicone Dildo
- ID 41 — ShantyMac VioletLength 12-Inch Silicone Dildo
- ID 42 — ShantyMac GiantForm Natural Silicone Dildo
- ID 43 — ShantyMac SevenInch Silicone Dildo
- ID 44 — ShantyMac NightGlow 9-Inch Dildo
- ID 45 — ShantyMac ColorPulse Battery Vibrator
- ID 46 — ShantyMac TrioLink 3M Remote Butt Plug
- ID 47 — ShantyMac PinkFit Adjustable Harness
- ID 48 — ShantyMac NoirFit Adjustable Harness
- ID 49 — ShantyMac PocketWave Mini Wand
- ID 50 — ShantyMac TwinTongue Double Stimulator
- ID 51 — ShantyMac OnyxMini Rabbit Vibrator
- ID 52 — ShantyMac DuoPleasure Intimate Vibrator
- ID 53 — ShantyMac BasicBeat Battery Vibrator
- ID 54 — ShantyMac OnyxCharge Rechargeable Bullet

## Corrected association

- ID 32 — ShantyMac NoirMesh Remote Bullet Panty now uses `/products/rcvibratorpanties.jpg`. The local image visibly depicts black lace panties together with a remote vibrator and charging accessories, matching the product. Only `image` and `imageAlt` were updated.

## Existing local assets not assigned

The repository also contains `rose.jpg`, `rose1.jpg`, `vibrator.jpg`, and `whitestrapon.jpg`. They are 5,400 × 6,600 JPEGs ranging from 778 KB to 2.2 MB. Their subject matter is broadly similar to several catalog listings, but available names and product descriptions do not establish exact model-to-image matches. They remain unassigned pending confirmation from the product owner or original supplier catalog.

## Homepage/catalog data findings

The products schema exposes `featured` and `bestseller` booleans but has no publication-status field. The current database had both flags false for every record. Homepage logic now chooses in-stock featured products first, then in-stock bestsellers, then the most recently added in-stock records. Out-of-stock records are excluded from these homepage sections. If no products are available, the page shows an empty state with a collection link.
