-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Dec 08, 2026 at 04:50 AM
-- Server version: 8.4.3
-- PHP Version: 8.3.33

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `site_kedaikopi_pangkalpinang`
--

-- --------------------------------------------------------

--
-- Table structure for table `candidate_sites`
--

CREATE TABLE `candidate_sites` (
  `site_id` int NOT NULL,
  `district_id` int NOT NULL,
  `user_id` int NOT NULL,
  `site_name` varchar(100) NOT NULL,
  `monthly_rent` decimal(12,2) DEFAULT NULL,
  `location` point NOT NULL SRID 4326,
  `suitability_score` decimal(5,2) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `candidate_sites`
--

INSERT INTO `candidate_sites` (`site_id`, `district_id`, `user_id`, `site_name`, `monthly_rent`, `location`, `suitability_score`, `created_at`) VALUES
(1, 1, 1, 'Kandidat A - Ruko Depan Alun-Alun', 4500000.00, 0xe610000001010000002506819543875a40cba145b6f3fd00c0, 88.50, '2026-11-03 10:41:18'),
(2, 2, 1, 'Kandidat B - Dekat Pertigaan Kampak', 2500000.00, 0xe61000000101000000cba145b6f3855a4017d9cef753e300c0, 92.00, '2026-11-03 10:41:18'),
(3, 4, 1, 'Kandidat C - Jalan Utama Air Itam', 3000000.00, 0xe6100000010100000062105839b4885a40c976be9f1a2f01c0, 75.00, '2026-11-03 10:41:18');

-- --------------------------------------------------------

--
-- Table structure for table `competitors`
--

CREATE TABLE `competitors` (
  `competitor_id` int NOT NULL,
  `district_id` int NOT NULL,
  `shop_name` varchar(100) NOT NULL,
  `price_range` enum('LOW','MID','HIGH') DEFAULT NULL,
  `rating` decimal(2,1) DEFAULT NULL,
  `location` point NOT NULL SRID 4326
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `competitors`
--

INSERT INTO `competitors` (`competitor_id`, `district_id`, `shop_name`, `price_range`, `rating`, `location`) VALUES
(1, 1, 'Kopi Kenangan - Jalan Masjid Jamik', 'MID', 4.7, 0xe61000000101000000107a36ab3e875a40e25817b7d10001c0),
(2, 1, 'Janji Jiwa - Taman Sari', 'LOW', 4.5, 0xe6100000010100000057ec2fbb27875a40b0726891edfc00c0),
(3, 1, 'Kopi Tung Tau - Pusat Alun-Alun', 'MID', 4.6, 0xe6100000010100000017d9cef753875a408f53742497ff00c0),
(4, 2, 'Warkop Kampak Premium', 'LOW', 4.3, 0xe61000000101000000ae47e17a14865a404c37894160e500c0),
(5, 2, 'Bumi Kopi Gerunggang', 'MID', 4.8, 0xe61000000101000000bc96900f7a865a403bdf4f8d97ee00c0),
(6, 3, 'Kopi Dari Hati Rangkui', 'LOW', 4.4, 0xe61000000101000000508d976e12875a40b4c876be9f1a01c0),
(7, 4, 'Insomnia Coffee Bukit Intan', 'MID', 4.5, 0xe610000001010000009cc420b072885a40295c8fc2f52801c0);

-- --------------------------------------------------------

--
-- Table structure for table `districts`
--

CREATE TABLE `districts` (
  `district_id` int NOT NULL,
  `district_name` varchar(100) NOT NULL,
  `population` int DEFAULT NULL,
  `income_level` enum('LOW','MID','HIGH') DEFAULT NULL,
  `boundary` polygon NOT NULL SRID 4326,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `districts`
--

INSERT INTO `districts` (`district_id`, `district_name`, `population`, `income_level`, `boundary`, `created_at`) VALUES
(1, 'Taman Sari', 20500, 'HIGH', 0xe6100000010300000001000000050000001f85eb51b8865a40f6285c8fc2f500c048e17a14ae875a40f6285c8fc2f500c048e17a14ae875a4014ae47e17a1401c01f85eb51b8865a4014ae47e17a1401c01f85eb51b8865a40f6285c8fc2f500c0, '2026-11-03 10:41:18'),
(2, 'Gerunggang', 46000, 'MID', 0xe61000000103000000010000000500000085eb51b81e855a40cdcccccccccc00c0d7a3703d0a875a40cdcccccccccc00c0d7a3703d0a875a4000000000000001c085eb51b81e855a4000000000000001c085eb51b81e855a40cdcccccccccc00c0, '2026-11-03 10:41:18'),
(3, 'Rangkui', 39000, 'MID', 0xe6100000010300000001000000050000006666666666865a400ad7a3703d0a01c00000000000885a400ad7a3703d0a01c00000000000885a4033333333333301c06666666666865a4033333333333301c06666666666865a400ad7a3703d0a01c0, '2026-11-03 10:41:18'),
(4, 'Bukit Intan', 38000, 'MID', 0xe6100000010300000001000000050000000000000000885a4014ae47e17a1401c00ad7a3703d8a5a4014ae47e17a1401c00ad7a3703d8a5a4052b81e85eb5101c00000000000885a4052b81e85eb5101c00000000000885a4014ae47e17a1401c0, '2026-11-03 10:41:18'),
(5, 'Pangkal Balam', 22000, 'LOW', 0xe61000000103000000010000000500000048e17a14ae875a40d7a3703d0ad700c09a99999999895a40d7a3703d0ad700c09a99999999895a400ad7a3703d0a01c048e17a14ae875a400ad7a3703d0a01c048e17a14ae875a40d7a3703d0ad700c0, '2026-11-03 10:41:18'),
(6, 'Gabek', 34000, 'MID', 0xe6100000010300000001000000050000006666666666865a40a4703d0ad7a300c0713d0ad7a3885a40a4703d0ad7a300c0713d0ad7a3885a40e17a14ae47e100c06666666666865a40e17a14ae47e100c06666666666865a40a4703d0ad7a300c0, '2026-11-03 10:41:18'),
(7, 'Girimaya', 20000, 'HIGH', 0xe6100000010300000001000000050000008fc2f5285c875a40295c8fc2f52801c0295c8fc2f5885a40295c8fc2f52801c0295c8fc2f5885a4052b81e85eb5101c08fc2f5285c875a4052b81e85eb5101c08fc2f5285c875a40295c8fc2f52801c0, '2026-11-03 10:41:18');

-- --------------------------------------------------------

--
-- Table structure for table `poi_places`
--

CREATE TABLE `poi_places` (
  `poi_id` int NOT NULL,
  `district_id` int NOT NULL,
  `poi_name` varchar(100) NOT NULL,
  `poi_type` varchar(30) NOT NULL,
  `location` point NOT NULL SRID 4326
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `poi_places`
--

INSERT INTO `poi_places` (`poi_id`, `district_id`, `poi_name`, `poi_type`, `location`) VALUES
(1, 1, 'Alun-Alun Taman Merdeka (ATM)', 'PUBLIC_SPACE', 0xe610000001010000009eefa7c64b875a40e5d022dbf9fe00c0),
(2, 1, 'Bangka Trade Center (BTC)', 'MALL', 0xe610000001010000008195438b6c875a40a01a2fdd240601c0),
(3, 2, 'Universitas Bangka Belitung (Kampus Kampak)', 'CAMPUS', 0xe61000000101000000e7fba9f1d2855a4077be9f1a2fdd00c0),
(4, 4, 'Kantor Gubernur Kepulauan Bangka Belitung', 'OFFICE', 0xe61000000101000000b6f3fdd478895a403d0ad7a3703d01c0),
(5, 7, 'Bandara Depati Amir', 'TRANSPORT', 0xe6100000010100000046b6f3fdd4885a40b29defa7c64b01c0);

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `user_id` int NOT NULL,
  `full_name` varchar(100) NOT NULL,
  `email` varchar(100) NOT NULL,
  `role` enum('OWNER','ADMIN') NOT NULL DEFAULT 'OWNER',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`user_id`, `full_name`, `email`, `role`, `created_at`) VALUES
(1, 'Rian Pratama', 'rian.owner@gmail.com', 'OWNER', '2026-11-03 10:41:18'),
(2, 'Admin Pangkalpinang', 'admin.gis@pangkalpinang.go.id', 'ADMIN', '2026-11-03 10:41:18');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `candidate_sites`
--
ALTER TABLE `candidate_sites`
  ADD PRIMARY KEY (`site_id`),
  ADD KEY `district_id` (`district_id`),
  ADD KEY `user_id` (`user_id`),
  ADD SPATIAL KEY `idx_site_location` (`location`);

--
-- Indexes for table `competitors`
--
ALTER TABLE `competitors`
  ADD PRIMARY KEY (`competitor_id`),
  ADD KEY `district_id` (`district_id`),
  ADD SPATIAL KEY `idx_comp_location` (`location`);

--
-- Indexes for table `districts`
--
ALTER TABLE `districts`
  ADD PRIMARY KEY (`district_id`),
  ADD SPATIAL KEY `idx_boundary` (`boundary`);

--
-- Indexes for table `poi_places`
--
ALTER TABLE `poi_places`
  ADD PRIMARY KEY (`poi_id`),
  ADD KEY `district_id` (`district_id`),
  ADD SPATIAL KEY `idx_poi_location` (`location`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `candidate_sites`
--
ALTER TABLE `candidate_sites`
  MODIFY `site_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `competitors`
--
ALTER TABLE `competitors`
  MODIFY `competitor_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT for table `districts`
--
ALTER TABLE `districts`
  MODIFY `district_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT for table `poi_places`
--
ALTER TABLE `poi_places`
  MODIFY `poi_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `user_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `candidate_sites`
--
ALTER TABLE `candidate_sites`
  ADD CONSTRAINT `candidate_sites_ibfk_1` FOREIGN KEY (`district_id`) REFERENCES `districts` (`district_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `candidate_sites_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints for table `competitors`
--
ALTER TABLE `competitors`
  ADD CONSTRAINT `competitors_ibfk_1` FOREIGN KEY (`district_id`) REFERENCES `districts` (`district_id`) ON DELETE CASCADE;

--
-- Constraints for table `poi_places`
--
ALTER TABLE `poi_places`
  ADD CONSTRAINT `poi_places_ibfk_1` FOREIGN KEY (`district_id`) REFERENCES `districts` (`district_id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
