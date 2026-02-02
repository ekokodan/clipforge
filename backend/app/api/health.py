"""Health Check Endpoint"""

from flask import Blueprint, jsonify
import os

health_bp = Blueprint('health', __name__)


@health_bp.route('/api/health')
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'service': 'clipforge',
        'version': '1.0.0',
        'features': {
            'anthropicConfigured': bool(os.getenv('ANTHROPIC_API_KEY')),
            'openaiConfigured': bool(os.getenv('OPENAI_API_KEY')),
        }
    })
