import express from "express";
import { auth } from "../middleware/auth";
import {
  analyzeTextEndpoint,
  getConversationMemories,
  getCopingRecommendations,
  getMlInsights,
  submitCopingFeedback,
} from "../controllers/mlController";

const router = express.Router();
router.use(auth);

router.get("/insights", getMlInsights);
router.get("/recommendations", getCopingRecommendations);
router.post("/recommendations/feedback", submitCopingFeedback);
router.get("/memories", getConversationMemories);
router.post("/analyze-text", analyzeTextEndpoint);

export default router;
